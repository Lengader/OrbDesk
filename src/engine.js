(async () => {
  window.__orbDeskEngine?.stop();
  let active = true;
  let skipRequested = false;
  let releaseCurrent = () => {};
  let claimed = 0;
  const status = { phase: "initializing", error: null };
  const emit = event => console.log("ORBDESK_EVENT " + JSON.stringify(event));
  const log = (message, level = "info") => emit({ message, level });
  const sleep = async milliseconds => {
    const end = Date.now() + milliseconds;
    while (active && Date.now() < end) await new Promise(resolve => setTimeout(resolve, Math.min(500, end - Date.now())));
  };
  window.__orbDeskEngine = {
    status() { return { ...status }; },
    stop() {
      active = false;
      status.phase = "idle";
      releaseCurrent();
      emit({ view: { phase: "idle", current: null } });
    },
    skip() { skipRequested = true; }
  };

  try {
    let identifiedApi;
    async function locateModules() {
      const webpack = window.Vencord?.Webpack;
      const common = webpack?.Common || {};
      const loaders = [];
      if (typeof webpackChunkdiscord_app !== "undefined") {
        webpackChunkdiscord_app.push([[Symbol()], {}, require => { loaders.push(require); }]);
        webpackChunkdiscord_app.pop();
      }
      const exports = [];
      const seen = new Set();
      function collect(value, runtime) {
        if (!value || !["object", "function"].includes(typeof value) || seen.has(value)) return;
        seen.add(value);
        exports.push(value);
        if (runtime?.aE) {
          try { collect(value[runtime.aE], runtime); } catch {}
        }
        for (const key of Object.keys(value)) {
          try { const item = value[key]; if (item && ["object", "function"].includes(typeof item) && !seen.has(item)) { seen.add(item); exports.push(item); } } catch {}
        }
      }
      const caches = [{ cache: webpack?.cache }].concat(loaders.map(runtime => ({ cache: runtime.c, runtime })));
      for (const { cache, runtime } of caches) {
        for (const module of Object.values(cache || {})) {
          try { collect(module.exports, runtime); } catch {}
        }
      }
      function hasMethod(value, method) {
        try {
          for (let owner = value, depth = 0; owner && depth < 12; owner = Object.getPrototypeOf(owner), depth++) {
            const descriptor = Object.getOwnPropertyDescriptor(owner, method);
            if (descriptor) return typeof descriptor.value === "function" || (typeof descriptor.get === "function" && typeof value[method] === "function");
          }
        } catch {}
        return false;
      }
      function find(name, methods) {
        const matches = value => {
          try {
            return value && !(hasMethod(value, "getQuest") && hasMethod(value, "getRunningGames")) &&
              methods.every(method => hasMethod(value, method)) &&
              (name !== "QuestsStore" || typeof value.quests?.values === "function");
          }
          catch { return false; }
        };
        try { if (matches(common[name])) return common[name]; } catch {}
        try {
          const candidate = webpack?.findByProps?.(...methods);
          if (matches(candidate)) return candidate;
        } catch {}
        return exports.find(matches);
      }
      const quests = find("QuestsStore", ["getQuest"]);
      const dispatcher = quests?._dispatcher || find("FluxDispatcher", ["dispatch", "subscribe", "unsubscribe"]);
      const games = find("RunningGameStore", ["getRunningGames", "getGameForPID"]);
      const streaming = find("ApplicationStreamingStore", ["getStreamerActiveStreamMetadata"]);
      const channels = find("ChannelStore", ["getSortedPrivateChannels"]);
      const guildChannels = find("GuildChannelStore", ["getAllGuilds"]);
      const api = common.RestAPI || identifiedApi || exports.find(candidate => {
        try {
          const methods = ["get", "post", "put", "patch", "del"];
          const keys = Object.keys(candidate);
          return keys.length === methods.length && keys.every(key => methods.includes(key)) && methods.every(method => hasMethod(candidate, method));
        } catch { return false; }
      });
      const missing = [];
      if (!api) missing.push("HTTP API");
      if (!quests?.quests?.values) missing.push("хранилище квестов (getQuest)");
      if (!dispatcher) missing.push("диспетчер событий");
      identifiedApi = api;
      let loggedIn = true;
      try {
        if (typeof common.UserStore?.getCurrentUser === "function") loggedIn = Boolean(common.UserStore.getCurrentUser());
      } catch { loggedIn = false; }
      return { api, quests, dispatcher, games, streaming, channels, guildChannels, missing, loggedIn };
    }
    const initializationDeadline = Date.now() + 120000;
    let modules;
    let lastDetail = "";
    while (active) {
      modules = await locateModules();
      if (!modules.missing.length && modules.loggedIn) break;
      const detail = modules.loggedIn
        ? `Discord загружается. Ожидаю модули: ${modules.missing.join(", ")}.`
        : "Ожидаю входа в аккаунт Discord.";
      status.detail = detail;
      if (Date.now() >= initializationDeadline) throw new Error(detail + " Время ожидания истекло.");
      if (detail !== lastDetail) {
        lastDetail = detail;
        emit({ view: { phase: "connecting", detail, error: null } });
      }
      await sleep(1000);
    }
    if (!active) return;
    const { api, quests, dispatcher, games, streaming, channels, guildChannels } = modules;

    async function request(method, url, body) {
      if (!active) throw new Error("Остановлено");
      if (!/^\/quests\/\d+\/(enroll|heartbeat|video-progress|claim-reward)$/.test(url)) throw new Error("Недопустимый путь запроса.");
      const response = await api[method]({ url, body });
      if (!response || response.status < 200 || response.status >= 300 || typeof response.body !== "object") {
        throw new Error(`Discord ответил HTTP ${response?.status || "?"}`);
      }
      return response.body;
    }
    const types = ["WATCH_VIDEO", "WATCH_VIDEO_ON_MOBILE", "PLAY_ON_DESKTOP", "PLAY_ON_DESKTOP_V2", "STREAM_ON_DESKTOP", "PLAY_ACTIVITY"];
    const taskOf = quest => {
      const config = quest.config.taskConfig ?? quest.config.taskConfigV2;
      const type = types.find(type => config?.tasks?.[type]);
      return type ? { type, target: config.tasks[type].target } : null;
    };
    const nameOf = quest => quest.config.messages?.questName || quest.config.application?.name || "Квест";

    async function work(quest, task) {
      const { type, target } = task;
      if (!Number.isFinite(target) || target <= 0) throw new Error("У квеста отсутствует цель.");
      const applicationId = quest.config.application?.id;
      const name = nameOf(quest);
      let progress = quest.userStatus?.progress?.[type]?.value || 0;
      let lastChange = Date.now();
      const deadline = Date.now() + Math.max(600000, (target - progress + 300) * 1000);
      const cleanups = [];
      let cleaned = false;
      const release = () => {
        if (cleaned) return;
        cleaned = true;
        for (const cleanup of cleanups.reverse()) {
          try { cleanup(); } catch (error) { log(String(error.message || error), "warn"); }
        }
      };
      releaseCurrent = release;
      skipRequested = false;
      function report(value) {
        if (!active) return;
        if (Number.isFinite(value) && value > progress) { progress = value; lastChange = Date.now(); }
        emit({ view: { current: name, type, progress: Math.min(100, Math.round(progress / target * 100)), seconds: Math.floor(progress), target } });
      }
      let streamKey;
      try {
        if (/^PLAY_ON_DESKTOP/.test(type)) {
          if (!games || typeof games.getDebugRunningGame !== "function") throw new Error("Обработчик игры недоступен в этой версии клиента.");
          const previous = games.getDebugRunningGame();
          const pid = 1000 + Math.floor(Math.random() * 30000);
          const game = { id: applicationId, name: quest.config.application?.name || name, exeName: "quest.exe", exePath: `c:/orbdesk/${applicationId}/quest.exe`, cmdLine: "", pid, pidPath: [pid], hidden: false, isLauncher: false, start: Date.now(), lastFocused: Math.floor(Date.now() / 1000) };
          dispatcher.dispatch({ type: "RUNNING_GAME_SET_DEBUG_GAME", game });
          cleanups.push(() => {
            if (games.getDebugRunningGame() === game) dispatcher.dispatch({ type: "RUNNING_GAME_SET_DEBUG_GAME", game: previous ?? null });
          });
        }
        if (type === "STREAM_ON_DESKTOP") {
          if (!streaming) throw new Error("Модуль трансляций недоступен.");
          const original = streaming.getStreamerActiveStreamMetadata;
          const replacement = () => ({ id: applicationId, pid: 1000, sourceName: null });
          streaming.getStreamerActiveStreamMetadata = replacement;
          cleanups.push(() => { if (streaming.getStreamerActiveStreamMetadata === replacement) streaming.getStreamerActiveStreamMetadata = original; });
          const listener = event => {
            if (event.questId && event.questId !== quest.id) return;
            report(event.userStatus?.progress?.[type]?.value ?? event.userStatus?.streamProgressSeconds);
          };
          dispatcher.subscribe("QUESTS_SEND_HEARTBEAT_SUCCESS", listener);
          cleanups.push(() => dispatcher.unsubscribe("QUESTS_SEND_HEARTBEAT_SUCCESS", listener));
          log("Для квеста с трансляцией включи показ экрана в голосовом канале.", "warn");
        }
        if (type === "PLAY_ACTIVITY") {
          const channelId = channels?.getSortedPrivateChannels?.()?.[0]?.id ?? Object.values(guildChannels?.getAllGuilds?.() || {}).find(guild => guild?.VOCAL?.length)?.VOCAL?.[0]?.channel?.id;
          if (!channelId) throw new Error("Для активности не найден канал.");
          streamKey = `call:${channelId}:1`;
        }
        report(progress);
        while (active && !skipRequested && progress < target) {
          if (Date.now() > deadline || Date.now() - lastChange > 180000) throw new Error("Три минуты без подтверждённого прогресса. Квест отложен.");
          if (type.startsWith("WATCH_VIDEO")) {
            const next = Math.min(target, progress + 7);
            await sleep((next - progress) * 1000);
            if (!active || skipRequested) break;
            const response = await request("post", `/quests/${quest.id}/video-progress`, { timestamp: next });
            if (response.completed_at) report(target);
            else report(next);
          } else if (type === "STREAM_ON_DESKTOP") {
            await sleep(2000);
          } else {
            await sleep(20000);
            if (!active || skipRequested) break;
            const body = streamKey ? { stream_key: streamKey, terminal: false } : { application_id: applicationId, terminal: false };
            const response = await request("post", `/quests/${quest.id}/heartbeat`, body);
            report(response.progress?.[type]?.value);
            if (response.completed_at) report(target);
          }
        }
        if (!active || skipRequested) return false;
        if (streamKey) await request("post", `/quests/${quest.id}/heartbeat`, { stream_key: streamKey, terminal: true });
        return progress >= target;
      } finally {
        release();
        if (releaseCurrent === release) releaseCurrent = () => {};
      }
    }

    const completed = new Set();
    const retry = new Map();
    status.phase = "running";
    emit({ view: { phase: "running", done: 0, error: null, detail: null } });
    log("Подключено. Ищу доступные квесты.", "success");
    while (active) {
      const list = [...quests.quests.values()].filter(quest => new Date(quest.config.expiresAt).getTime() > Date.now());
      const supported = list.filter(taskOf);
      emit({ view: { total: supported.length, done: claimed, quests: supported.slice(0, 100).map(quest => ({ id: quest.id, name: nameOf(quest), type: taskOf(quest).type, state: quest.userStatus?.claimedAt || completed.has(quest.id) ? "Получено" : quest.userStatus?.completedAt ? "Готово" : "Ожидает" })) } });
      for (let quest of supported) {
        if (!active) break;
        if (quest.userStatus?.claimedAt || completed.has(quest.id) || (retry.get(quest.id) || 0) > Date.now()) continue;
        try {
          if (!quest.userStatus?.enrolledAt) {
            log(`Принимаю ${nameOf(quest)}`);
            await request("post", `/quests/${quest.id}/enroll`, { location: 11 });
            await sleep(2000);
            if (!active) break;
            quest = quests.getQuest(quest.id) || quest;
          }
          let ready = Boolean(quest.userStatus?.completedAt);
          if (!ready) ready = await work(quest, taskOf(quest));
          if (!active) break;
          if (!ready) { retry.set(quest.id, Date.now() + 300000); continue; }
          const response = await request("post", `/quests/${quest.id}/claim-reward`, { location: 11, platform: 4 });
          if (!active) break;
          if (response.errors?.length || response.captcha_key || response.type === "captcha_required") throw new Error("Discord требует ручного получения награды или CAPTCHA.");
          completed.add(quest.id);
          claimed++;
          log(`Награда получена — ${nameOf(quest)}`, "success");
          emit({ view: { done: claimed, progress: 100 } });
        } catch (error) {
          if (active) log(`${nameOf(quest)} — ${String(error.message || error).slice(0, 300)}`, "warn");
          retry.set(quest.id, Date.now() + 300000);
        }
      }
      if (active) emit({ view: { current: null, progress: 0 } });
      await sleep(20000);
    }
  } catch (error) {
    if (!active) return;
    releaseCurrent();
    active = false;
    status.phase = "error";
    status.error = String(error.message || error);
    log(status.error, "error");
    emit({ view: { phase: "error", current: null, error: status.error } });
  }
})();
