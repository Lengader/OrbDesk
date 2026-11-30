const t = OrbI18n.t;
let lastView = { phase: "idle" };
let currentSettings = { discordPath: null };
function renderSettings(value = currentSettings) { currentSettings = value; element("discord-path").textContent = value.discordPath || t("Автоматический поиск"); }
let selectedPanel = "overview";
const element = id => document.getElementById(id);
let sessionStart = null;
let sessionEnded = null;
let filter = "all";
const logs = [];
const labels = { idle: "Готов к подключению", connecting: "Подключение", running: "Работает", error: "Требуется внимание" };
function render(view) {
  lastView = view;
  const connecting = view.phase === "connecting";
  const busy = connecting || view.phase === "running";
  element("pick-discord").disabled = busy;
  element("auto-discord").disabled = busy;
  if (view.startedAt && view.startedAt !== sessionStart) { sessionStart = view.startedAt; sessionEnded = null; }
  if (!busy && sessionStart && !sessionEnded) sessionEnded = Date.now();
  element("state").textContent = t(labels[view.phase] || view.phase);
  element("connection-dot").classList.toggle("live", view.phase === "running");
  element("start").disabled = busy;
  element("stop").disabled = !busy;
  element("skip").disabled = view.phase !== "running" || !view.current;
  const failed = view.phase === "error";
  const hero = element("current").closest(".hero");
  hero.classList.toggle("error", failed);
  hero.classList.toggle("connecting", connecting);
  element("hero-label").textContent = t(connecting ? "Подключение к Discord" : "Текущий квест");
  element("current").textContent = t(failed ? "Не удалось запустить" : connecting ? "Ожидаю Discord" : view.current || (busy ? "Ищу доступные квесты" : "Готов к запуску"));
  element("hint").textContent = t(failed ? view.error || "Причина ошибки указана в журнале." : connecting ? view.detail || "Дождись полной загрузки клиента и входа в аккаунт." : view.current ? `${view.seconds || 0} из ${view.target || 0} секунд подтверждённого прогресса` : busy ? "Новые задания проверяются каждые 20 секунд." : "Нажми «Начать». При необходимости Discord перезапустится для подключения.");
  if (failed) element("hint").setAttribute("role", "alert");
  else element("hint").removeAttribute("role");
  const progress = Math.max(0, Math.min(100, Number(view.progress) || 0));
  element("progress").value = progress;
  element("percent").textContent = t(connecting ? "···" : `${progress}%`);
  element("ring-label").textContent = t(connecting ? "подключение" : "выполнено");
  element("progress-ring").style.setProperty("--progress", `${progress}%`);
  element("total").textContent = t(view.phase === "running" ? view.total ?? 0 : "—");
  element("done").textContent = t(view.done || 0);
  if (view.quests) {
    const list = element("quests");
    list.replaceChildren();
    element("queue-count").textContent = t(`${view.quests.length} в списке`);
    for (const quest of view.quests) {
      const row = document.createElement("div"); row.className = "quest";
      const description = document.createElement("div");
      const name = document.createElement("b"); name.textContent = t(quest.name);
      const type = document.createElement("p"); type.textContent = t(quest.type);
      description.append(name, type);
      const status = document.createElement("span"); status.textContent = t(quest.state);
      row.append(description, status); list.append(row);
    }
    if (!view.quests.length) {
      const empty = document.createElement("p"); empty.className = "empty";
      empty.textContent = t("Доступных квестов пока нет. Поиск продолжится автоматически.");
      list.append(empty);
    }
  }
}
function logRow(item) {
  const row = document.createElement("div");
  row.className = `log-line ${["warn", "error", "success"].includes(item.level) ? item.level : "info"}`;
  const time = document.createElement("time");
  time.textContent = t(new Date(item.time).toLocaleTimeString(OrbI18n.language, { hour12: false }));
  const message = document.createElement("span"); message.textContent = t(item.message);
  row.append(time, message); return row;
}
function renderLogs() {
  const list = element("logs"); list.replaceChildren();
  for (const item of logs) if (filter === "all" || ["warn", "error"].includes(item.level)) list.append(logRow(item));
  if (!list.children.length) { const empty = document.createElement("p"); empty.className = "empty"; empty.textContent = t("Событий пока нет."); list.append(empty); }
  list.scrollTop = list.scrollHeight;
  const recent = element("recent-logs"); recent.replaceChildren();
  for (const item of logs.slice(-5).reverse()) recent.append(logRow(item));
  if (!logs.length) { const empty = document.createElement("p"); empty.className = "empty"; empty.textContent = t("Ожидаю начало сеанса"); recent.append(empty); }
}
function appendLog(item) { logs.push(item); if (logs.length > 400) logs.shift(); renderLogs(); }
function action(callback) { return async () => { try { await callback(); } catch (error) { appendLog({ time: Date.now(), level: "error", message: error.message }); } }; }
function selectPanel(selected) {
  selectedPanel = selected;
  for (const panel of document.querySelectorAll(".panel")) panel.hidden = panel.id !== selected;
  for (const item of document.querySelectorAll(".nav")) item.classList.toggle("active", item.dataset.panel === selected);
  element("heading").textContent = t(selected === "journal" ? "Журнал событий" : "Квесты Discord");
}
element("github").addEventListener("click", action(() => window.desk.github()));
async function choosePath(callback) {
  element("path-error").textContent = "";
  try { renderSettings(await callback()); }
  catch (error) { element("path-error").textContent = t(error.message); }
}
element("pick-discord").addEventListener("click", () => choosePath(() => window.desk.pickDiscord()));
element("auto-discord").addEventListener("click", () => choosePath(() => window.desk.autoDiscord()));
window.desk.settings().then(renderSettings).catch(error => appendLog({ time: Date.now(), level: "error", message: error.message }));
element("settings").addEventListener("click", () => element("settings-dialog").showModal());
element("close-settings").addEventListener("click", () => element("settings-dialog").close());
element("language-select").addEventListener("change", event => {
  OrbI18n.setLanguage(event.target.value);
  renderSettings();
  render(lastView);
  renderLogs();
  selectPanel(selectedPanel);
});
element("start").addEventListener("click", action(() => window.desk.start()));
element("stop").addEventListener("click", action(() => window.desk.stop()));
element("skip").addEventListener("click", action(() => window.desk.skip()));
element("minimize").addEventListener("click", action(() => window.desk.minimize()));
element("close-window").addEventListener("click", action(() => window.desk.close()));
element("copy-logs").addEventListener("click", action(() => window.desk.copy(logs.map(item => `${new Date(item.time).toLocaleTimeString(OrbI18n.language)} ${t(item.message)}`).join("\n"))));
element("clear").addEventListener("click", () => { logs.length = 0; renderLogs(); });
element("help").addEventListener("click", () => element("help-dialog").showModal());
element("close-help").addEventListener("click", () => element("help-dialog").close());
element("show-journal").addEventListener("click", () => selectPanel("journal"));
for (const button of document.querySelectorAll(".nav")) button.addEventListener("click", () => selectPanel(button.dataset.panel));
for (const button of document.querySelectorAll(".filter")) button.addEventListener("click", () => {
  filter = button.dataset.filter;
  for (const item of document.querySelectorAll(".filter")) item.classList.toggle("active", item === button);
  renderLogs();
});
setInterval(() => {
  if (!sessionStart) return;
  const seconds = Math.max(0, Math.floor(((sessionEnded || Date.now()) - sessionStart) / 1000));
  element("elapsed").textContent = t(`${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`);
}, 1000);
window.desk.onView(render);
window.desk.onLog(appendLog);
window.desk.snapshot().then(snapshot => {
  render(snapshot.view);
  for (const item of snapshot.messages) appendLog(item);
  element("version").textContent = t(`v${snapshot.version}`);
}).catch(error => appendLog({ time: Date.now(), message: error.message, level: "error" }));
