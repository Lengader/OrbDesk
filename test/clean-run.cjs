const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { execFileSync } = require("node:child_process");
const root = path.join(__dirname, "..");
const engine = fs.readFileSync(path.join(root, "src", "engine.js"), "utf8");

test("application scripts parse", () => {
  for (const file of ["src/main.cjs", "src/preload.cjs", "src/engine.js", "src/ui/app.js", "src/ui/i18n.js", "scripts/build.js"]) {
    execFileSync(process.execPath, ["--check", path.join(root, file)]);
  }
});

test("renderer element references match the independent HTML", () => {
  const html = fs.readFileSync(path.join(root, "src/ui/index.html"), "utf8");
  const script = fs.readFileSync(path.join(root, "src/ui/app.js"), "utf8");
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]));
  for (const match of script.matchAll(/element\("([^"]+)"\)/g)) assert(ids.has(match[1]), match[1]);
});

test("missing Discord modules are reported without an unhandled error", async () => {
  const events = [];
  let clock = 0;
  const sandbox = {
    window: {},
    Date: { now: () => clock },
    console: { log: value => events.push(JSON.parse(value.slice(14))) },
    setTimeout(callback, milliseconds) { return setTimeout(() => { clock += milliseconds; callback(); }, 0); }
  };
  await vm.runInNewContext(engine, sandbox);
  assert(events.some(event => event.view?.phase === "error"));
  assert(events.some(event => event.level === "error"));
});

test("empty quest list can start and stop without making account requests", async () => {
  const events = [];
  const sandbox = {
    window: { Vencord: { Webpack: { Common: {
      RestAPI: { post: () => { throw new Error("Unexpected account request"); } },
      QuestsStore: { quests: new Map(), getQuest() {} },
      FluxDispatcher: { dispatch() {}, subscribe() {}, unsubscribe() {} }
    } } } },
    setTimeout,
    console: { log(value) {
      const event = JSON.parse(value.slice(14));
      events.push(event);
      if (event.view?.quests) sandbox.window.__orbDeskEngine.stop();
    } }
  };
  await vm.runInNewContext(engine, sandbox);
  assert(events.some(event => event.view?.phase === "running"));
  assert.equal(events.at(-1).view?.phase, "idle");
});

for (const credited of [true, false]) {
  test(credited ? "server-confirmed video reward is counted" : "rejected reward is never counted as received", async () => {
    let clock = 100000;
    class Clock extends Date {
      constructor(...arguments_) { super(...(arguments_.length ? arguments_ : [clock])); }
      static now() { return clock; }
    }
    const quest = {
      id: "12345",
      config: { expiresAt: "2999-01-01", messages: { questName: "Fixture quest" }, taskConfig: { tasks: { WATCH_VIDEO: { target: 1 } } } },
      userStatus: {}
    };
    const calls = [];
    const events = [];
    const sandbox = {
      Date: Clock,
      setTimeout(callback, milliseconds) { return setTimeout(() => { clock += milliseconds; callback(); }, 1); },
      window: { Vencord: { Webpack: { Common: {
        QuestsStore: { quests: new Map([[quest.id, quest]]), getQuest: () => quest },
        FluxDispatcher: { dispatch() {}, subscribe() {}, unsubscribe() {} },
        RestAPI: { async post({ url }) {
          calls.push(url);
          if (url.endsWith("/enroll")) { quest.userStatus.enrolledAt = "now"; return { status: 200, body: {} }; }
          if (url.endsWith("/video-progress")) return { status: 200, body: credited ? { completed_at: "now" } : {} };
          if (url.endsWith("/claim-reward")) return { status: credited ? 200 : 400, body: {} };
          throw new Error("Unexpected endpoint " + url);
        } }
      } } } },
      console: { log(value) {
        const event = JSON.parse(value.slice(14));
        events.push(event);
        if (event.view?.done === 1 || event.level === "warn") sandbox.window.__orbDeskEngine.stop();
      } }
    };
    await vm.runInNewContext(engine, sandbox);
    assert(calls.some(url => url.endsWith("/claim-reward")));
    assert.equal(events.some(event => event.view?.done === 1), credited);
  });
}

for (const loginDelay of [0, 5000]) {
  test(`startup waits for delayed modules and login (${loginDelay}ms)`, async () => {
    let clock = 0;
    const events = [];
    const questStore = { quests: new Map(), getQuest() {} };
    const common = {
      RestAPI: { post() {} },
      UserStore: { getCurrentUser: () => clock >= loginDelay ? {} : null },
      get QuestsStore() { return clock >= 3000 ? questStore : null; },
      get FluxDispatcher() { return clock >= 3000 ? { dispatch() {}, subscribe() {}, unsubscribe() {} } : null; }
    };
    const sandbox = {
      window: { Vencord: { Webpack: { Common: common } } },
      Date: { now: () => clock },
      setTimeout(callback, milliseconds) { return setTimeout(() => { clock += milliseconds; callback(); }, 0); },
      console: { log(value) {
        const event = JSON.parse(value.slice(14));
        events.push(event);
        if (event.view?.quests) sandbox.window.__orbDeskEngine.stop();
      } }
    };
    await vm.runInNewContext(engine, sandbox);
    assert(clock >= Math.max(3000, loginDelay));
    assert(events.some(event => event.view?.phase === "connecting"));
    assert(events.some(event => event.view?.phase === "running"));
    assert(!events.some(event => event.view?.phase === "error"));
  });
}

for (const reload of [false, true]) {
  test(`desktop startup retries until engine is ready (reload=${reload})`, async () => {
    const main = fs.readFileSync(path.join(root, "src/main.cjs"), "utf8");
    const start = main.indexOf("async function initializeEngine(");
    const end = main.indexOf("\n}\n", start) + 2;
    assert(start >= 0 && end > start);
    let clock = 0;
    let connections = 0;
    let injections = 0;
    const updates = [];
    class Connection {
      constructor() { this.socket = { readyState: 1 }; this.initializing = true; this.number = ++connections; }
      async ready() {}
      async call() {}
      close() { this.socket.readyState = 3; }
      async evaluate(expression) {
        if (reload && this.number === 1) throw new Error("Execution context destroyed");
        if (expression.startsWith("typeof webpack")) return clock >= 2000;
        if (expression === "ENGINE_FIXTURE") { injections++; return; }
        return { phase: clock >= 5000 ? "running" : "initializing", detail: "Загрузка Discord" };
      }
    }
    const sandbox = {
      fs: { readFile: async () => "ENGINE_FIXTURE" }, path, __dirname: path.join(root, "src"),
      Date: { now: () => clock }, WebSocket: { OPEN: 1 }, DesktopConnection: Connection,
      targets: async () => ({}), update: value => updates.push(value),
      delay: async milliseconds => { clock += milliseconds; }
    };
    vm.runInNewContext("let connection = null;\n" + main.slice(start, end) + "\nglobalThis.boot = initializeEngine;", sandbox);
    await sandbox.boot(12345, () => false);
    assert(clock >= 5000);
    assert.equal(injections, 1);
    assert.equal(connections, reload ? 2 : 1);
    assert(updates.some(value => value.phase === "connecting"));
  });
}

for (const lookup of ["shape", "cache"]) {
  test(`singular QuestStore is found through ${lookup}`, async () => {
    const events = [];
    const questStore = { quests: new Map(), getQuest() {} };
    const webpack = {
      Common: {
        RestAPI: { post() {} },
        FluxDispatcher: { dispatch() {}, subscribe() {}, unsubscribe() {} }
      },
      cache: lookup === "cache" ? { loaded: { exports: { A: questStore } } } : {},
      findByProps: lookup === "shape" ? (...methods) => methods.includes("getQuest") ? questStore : null : undefined
    };
    const sandbox = {
      window: { Vencord: { Webpack: webpack } },
      setTimeout,
      console: { log(value) {
        const event = JSON.parse(value.slice(14));
        events.push(event);
        if (event.view?.quests) sandbox.window.__orbDeskEngine.stop();
      } }
    };
    await vm.runInNewContext(engine, sandbox);
    assert(events.some(event => event.view?.phase === "running"));
    assert(!events.some(event => event.view?.phase === "error"));
  });
}

test("stock Discord uses every runtime and ignores synthetic proxy methods", async () => {
  const events = [];
  let syntheticReads = 0;
  const fake = new Proxy({}, { get(_target, property) { if (typeof property === "string") syntheticReads++; return () => {}; } });
  const dispatcher = { dispatch() {}, subscribe() {}, unsubscribe() {} };
  const store = { quests: new Map(), getQuest() {}, _dispatcher: dispatcher };
  const api = Object.fromEntries(["get", "post", "put", "patch", "del"].map(key => [key, () => { throw new Error("Unexpected request"); }]));
  const asyncExports = Symbol("rspack exports");
  const promise = Promise.resolve();
  promise[asyncExports] = { store, dispatcher, api };
  const runtimes = [
    { c: { proxy: { exports: fake }, main: { exports: promise } }, aE: asyncExports },
    { c: {} }, { c: {} }, { c: { bootstrap: { exports: {} } } }
  ];
  const chunk = [];
  chunk.push = entry => { for (const runtime of runtimes) entry[2](runtime); return 1; };
  const sandbox = {
    window: {}, webpackChunkdiscord_app: chunk, setTimeout,
    console: { log(value) {
      const event = JSON.parse(value.slice(14)); events.push(event);
      if (event.view?.quests) sandbox.window.__orbDeskEngine.stop();
    } }
  };
  await vm.runInNewContext(engine, sandbox);
  assert(events.some(event => event.view?.phase === "running"));
  assert(!events.some(event => event.view?.phase === "error"));
  assert.equal(syntheticReads, 0);
});

test("custom Discord path supports spaces and tracks the latest app folder", async () => {
  const os = require("node:os");
  const { validExecutable, resolveSelected } = require("../src/discord-path.cjs");
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "orbdesk-path-"));
  const install = path.join(directory, "Другая папка с пробелами");
  for (const version of ["app-1.0.9", "app-1.0.10"]) {
    fs.mkdirSync(path.join(install, version), { recursive: true });
    fs.writeFileSync(path.join(install, version, "Discord.exe"), "fixture");
  }
  assert.equal(await resolveSelected(path.join(install, "app-1.0.8", "Discord.exe")), path.join(install, "app-1.0.10", "Discord.exe"));
  assert.equal(await validExecutable(path.join(install, "app-1.0.9")), false);
  assert.equal(await resolveSelected("Discord.exe"), null);
  assert.equal(await resolveSelected(path.join(install, "Update.exe")), null);
  const direct = path.join(install, "DiscordCanary.exe");
  fs.writeFileSync(direct, "fixture");
  assert.equal(await resolveSelected(direct), direct);
  assert.equal(await resolveSelected(path.join(directory, "missing", "Discord.exe")), null);
});

test("saved custom installation takes priority over automatic process detection", async () => {
  const os = require("node:os");
  const { resolveSelected } = require("../src/discord-path.cjs");
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "orbdesk-selected-"));
  const candidate = path.join(directory, "Discord.exe");
  fs.writeFileSync(candidate, "fixture");
  const main = fs.readFileSync(path.join(root, "src/main.cjs"), "utf8");
  const start = main.indexOf("async function settings()");
  const end = main.indexOf("function freePort()", start);
  const sandbox = { fs: fs.promises, path, resolveSelected, app: { getPath: () => directory }, run: () => { throw new Error("Automatic detection must not run"); } };
  vm.runInNewContext(main.slice(start, end) + "\nglobalThis.save = saveDiscordPath; globalThis.resolve = executable;", sandbox);
  await sandbox.save(candidate);
  assert.equal(await sandbox.resolve(), candidate);
  assert.equal(JSON.parse(fs.readFileSync(path.join(directory, "settings.json"), "utf8")).discordPath, candidate);
});
