const element = id => document.getElementById(id);
let sessionStart = null;
let sessionEnded = null;
let filter = "all";
const logs = [];
const labels = { idle: "Готов к подключению", connecting: "Подключение", running: "Работает", error: "Требуется внимание" };
function render(view) {
  const connecting = view.phase === "connecting";
  const busy = connecting || view.phase === "running";
  if (view.startedAt && view.startedAt !== sessionStart) { sessionStart = view.startedAt; sessionEnded = null; }
  if (!busy && sessionStart && !sessionEnded) sessionEnded = Date.now();
  element("state").textContent = labels[view.phase] || view.phase;
  element("connection-dot").classList.toggle("live", view.phase === "running");
  element("start").disabled = busy;
  element("stop").disabled = !busy;
  element("skip").disabled = view.phase !== "running" || !view.current;
  const failed = view.phase === "error";
  const hero = element("current").closest(".hero");
  hero.classList.toggle("error", failed);
  hero.classList.toggle("connecting", connecting);
  element("hero-label").textContent = connecting ? "Подключение к Discord" : "Текущий квест";
  element("current").textContent = failed ? "Не удалось запустить" : connecting ? "Ожидаю Discord" : view.current || (busy ? "Ищу доступные квесты" : "Готов к запуску");
  element("hint").textContent = failed ? view.error || "Причина ошибки указана в журнале." : connecting ? view.detail || "Дождись полной загрузки клиента и входа в аккаунт." : view.current ? `${view.seconds || 0} из ${view.target || 0} секунд подтверждённого прогресса` : busy ? "Новые задания проверяются каждые 20 секунд." : "Нажми «Начать». При необходимости Discord перезапустится для подключения.";
  if (failed) element("hint").setAttribute("role", "alert");
  else element("hint").removeAttribute("role");
  const progress = Math.max(0, Math.min(100, Number(view.progress) || 0));
  element("progress").value = progress;
  element("percent").textContent = connecting ? "···" : `${progress}%`;
  element("ring-label").textContent = connecting ? "подключение" : "выполнено";
  element("progress-ring").style.setProperty("--progress", `${progress}%`);
  element("total").textContent = view.phase === "running" ? view.total ?? 0 : "—";
  element("done").textContent = view.done || 0;
  if (view.quests) {
    const list = element("quests");
    list.replaceChildren();
    element("queue-count").textContent = `${view.quests.length} в списке`;
    for (const quest of view.quests) {
      const row = document.createElement("div"); row.className = "quest";
      const description = document.createElement("div");
      const name = document.createElement("b"); name.textContent = quest.name;
      const type = document.createElement("p"); type.textContent = quest.type;
      description.append(name, type);
      const status = document.createElement("span"); status.textContent = quest.state;
      row.append(description, status); list.append(row);
    }
    if (!view.quests.length) {
      const empty = document.createElement("p"); empty.className = "empty";
      empty.textContent = "Доступных квестов пока нет. Поиск продолжится автоматически.";
      list.append(empty);
    }
  }
}
function logRow(item) {
  const row = document.createElement("div");
  row.className = `log-line ${["warn", "error", "success"].includes(item.level) ? item.level : "info"}`;
  const time = document.createElement("time");
  time.textContent = new Date(item.time).toLocaleTimeString("ru", { hour12: false });
  const message = document.createElement("span"); message.textContent = item.message;
  row.append(time, message); return row;
}
function renderLogs() {
  const list = element("logs"); list.replaceChildren();
  for (const item of logs) if (filter === "all" || ["warn", "error"].includes(item.level)) list.append(logRow(item));
  if (!list.children.length) { const empty = document.createElement("p"); empty.className = "empty"; empty.textContent = "Событий пока нет."; list.append(empty); }
  list.scrollTop = list.scrollHeight;
  const recent = element("recent-logs"); recent.replaceChildren();
  for (const item of logs.slice(-5).reverse()) recent.append(logRow(item));
  if (!logs.length) { const empty = document.createElement("p"); empty.className = "empty"; empty.textContent = "Ожидаю начало сеанса"; recent.append(empty); }
}
function appendLog(item) { logs.push(item); if (logs.length > 400) logs.shift(); renderLogs(); }
function action(callback) { return async () => { try { await callback(); } catch (error) { appendLog({ time: Date.now(), level: "error", message: error.message }); } }; }
function selectPanel(selected) {
  for (const panel of document.querySelectorAll(".panel")) panel.hidden = panel.id !== selected;
  for (const item of document.querySelectorAll(".nav")) item.classList.toggle("active", item.dataset.panel === selected);
  element("heading").textContent = selected === "journal" ? "Журнал событий" : "Квесты Discord";
}
element("start").addEventListener("click", action(() => window.desk.start()));
element("stop").addEventListener("click", action(() => window.desk.stop()));
element("skip").addEventListener("click", action(() => window.desk.skip()));
element("minimize").addEventListener("click", action(() => window.desk.minimize()));
element("close-window").addEventListener("click", action(() => window.desk.close()));
element("copy-logs").addEventListener("click", action(() => window.desk.copy(logs.map(item => `${new Date(item.time).toLocaleTimeString("ru")} ${item.message}`).join("\n"))));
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
  element("elapsed").textContent = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}, 1000);
window.desk.onView(render);
window.desk.onLog(appendLog);
window.desk.snapshot().then(snapshot => {
  render(snapshot.view);
  for (const item of snapshot.messages) appendLog(item);
  element("version").textContent = `v${snapshot.version}`;
}).catch(error => appendLog({ time: Date.now(), message: error.message, level: "error" }));
