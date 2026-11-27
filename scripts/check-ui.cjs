const { app } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
app.setPath("userData", path.join(app.getPath("temp"), "orbdesk-ui-check-0.1.0"));
const timer = setTimeout(() => { console.error("UI check timed out"); app.exit(1); }, 20000);
app.on("browser-window-created", (_event, window) => {
  const errors = [];
  window.webContents.on("console-message", (_event, details) => {
    if (details.level === "error") errors.push(details.message);
  });
  window.webContents.once("did-finish-load", async () => {
    try {
      const state = await window.webContents.executeJavaScript(`(async () => {
        const snapshot = await window.desk.snapshot();
        const errors = [];
        if (snapshot.version !== "0.1.0") errors.push("version");
        if (typeof require !== "undefined") errors.push("Node exposed");
        if (document.getElementById("start").disabled) errors.push("start disabled");
        document.getElementById("help").click();
        if (!document.getElementById("help-dialog").open) errors.push("help dialog");
        document.getElementById("close-help").click();
        document.querySelector('[data-panel="journal"]').click();
        if (document.getElementById("journal").hidden) errors.push("journal navigation");
        document.querySelector('[data-panel="overview"]').click();
        render({ ...snapshot.view, phase: "error", error: "Диагностическая ошибка модулей" });
        if (document.getElementById("current").textContent !== "Не удалось запустить") errors.push("error heading");
        if (document.getElementById("hint").textContent !== "Диагностическая ошибка модулей") errors.push("error details");
        if (document.getElementById("hint").getAttribute("role") !== "alert") errors.push("error alert");
        render({ ...snapshot.view, phase: "connecting", detail: "Ожидаю входа в аккаунт Discord." });
        if (document.getElementById("hint").textContent !== "Ожидаю входа в аккаунт Discord.") errors.push("waiting detail");
        if (!document.getElementById("start").disabled || document.getElementById("stop").disabled) errors.push("connecting controls");
        appendLog({ time: Date.now(), level: "info", message: "Проверка подключения" });
        appendLog({ time: Date.now(), level: "error", message: "Проверка ошибки" });
        document.querySelector('[data-filter="important"]').click();
        if (document.querySelectorAll("#logs .log-line").length !== 1) errors.push("log filtering");
        document.getElementById("clear").click();
        document.querySelector('[data-filter="all"]').click();
        render(snapshot.view);
        return { title: document.title, version: snapshot.version, phase: snapshot.view.phase, errors };
      })()`);
      if (state.errors.length || errors.length) throw new Error(JSON.stringify({ state, errors }));
      window.show();
      await new Promise(resolve => setTimeout(resolve, 1500));
      const image = await window.webContents.capturePage();
      fs.writeFileSync(path.join(__dirname, "..", "dist", "OrbDesk-0.1.0-preview.png"), image.toPNG());
      console.log("UI_CHECK_PASSED", JSON.stringify(state));
      clearTimeout(timer);
      app.exit(0);
    } catch (error) { console.error(error); clearTimeout(timer); app.exit(1); }
  });
});
require("../src/main.cjs");
