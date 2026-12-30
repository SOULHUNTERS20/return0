// The analytics page. The visits come from GoatCounter, everything else from our database.
// As on the admin page, the database refuses to give these numbers to anyone else.

let goatKey = "";
let latestLoad = 0; // goes up each time, so a slow old answer can't replace a newer one

function byId(name) {
  return document.getElementById(name);
}

function show(id, text, className = "") {
  byId(id).textContent = text;
  byId(id).className = className;
}

loadAccount().then(start);

async function start() {
  if (!user) {
    show("message", "Log in with the admin account.");
    return;
  }
  const { data: isAdmin, error } = await db.rpc("is_admin");
  if (!error && !isAdmin) {
    show("message", "This page is only for the admin.");
    return;
  }
  if (error || !(await loadQuestions())) {
    show("message", "Could not reach the database. Refresh the page to try again.", "fail");
    return;
  }
  localStorage.setItem("return0-dont-count", "yes"); // visits.js stops counting this browser

  try {
    goatKey = await loadGoatKey();
  } catch (problem) {
    show("message", "The settings could not be loaded. Refresh the page to try again.", "fail");
    return;
  }
  byId("period").onchange = load;
  byId("key-form").onsubmit = saveKey;
  byId("analytics").hidden = false;
  load();
}

async function saveKey(event) {
  event.preventDefault(); // stop the browser from reloading the page
  const key = byId("key").value.trim();
  if (!/^[A-Za-z0-9]{10,200}$/.test(key)) {
    show("key-status", "This doesn't look like a key. Copy only the long code of letters and numbers.", "fail");
    return;
  }
  if (await saveGoatKey(key)) {
    goatKey = key;
    byId("key").value = "";
    show("key-status", "Saved.", "pass");
    load();
  } else {
    show("key-status", "The key could not be saved. Please try again.", "fail");
  }
}

// ---------- Loading ----------

async function load() {
  const thisLoad = ++latestLoad;
  const days = Number(byId("period").value);
  show("message", "Loading...");

  const answers = await Promise.all([
    db.rpc("admin_get_stats").single(), // in database-admin-stats.sql
    db.rpc("admin_get_days", { days: days }), // these two are in database-analytics.sql
    db.rpc("admin_get_solved", { days: days }),
  ]);
  if (thisLoad !== latestLoad) return;
  if (answers.some((answer) => answer.error)) {
    show("message", "The numbers could not be loaded. Refresh the page to try again.", "fail");
    return;
  }
  const [allTime, perDay, solved] = answers.map((answer) => answer.data);

  let visits = null; // stays null if GoatCounter can't be used
  let problem = goatKey ? "" : "Visits are not connected yet. Add your GoatCounter key at the bottom of this page.";
  if (goatKey) {
    try {
      visits = await loadVisits(goatKey, perDay[0].day); // in goatcounter.js
    } catch (error) {
      problem = error.message === "wrong key"
        ? "GoatCounter did not accept the key. Save a new one at the bottom of this page."
        : "GoatCounter did not answer, so visits are missing. Refresh the page to try again.";
    }
  }
  if (thisLoad !== latestLoad) return;

  show("message", problem, problem && goatKey ? "fail" : "");
  byId("key-area").open = !goatKey || problem.includes("the key");
  for (const area of document.querySelectorAll(".needs-visits")) area.hidden = !visits;
  showEverything(allTime, perDay, solved, visits);
}

// ---------- Showing ----------

function showEverything(allTime, perDay, solved, visits) {
  const sum = (name) => perDay.reduce((total, day) => total + day[name], 0);
  const numbers = [[sum("new_people"), "new people logged in"], [sum("solved"), "solved answers"]];
  if (visits) numbers.unshift([visits.total, "page visits"]);
  showNumbers(numbers);

  byId("all-time").textContent =
    "Since the start: " + allTime.people + " logged in, " + allTime.solvers + " of them solved something, " +
    allTime.solved + " solved answers.";

  if (visits) {
    showChart("visits-chart", perDay.map((day) => [day.day, visits.days[day.day] || 0]));
    showRanking("websites", visits.websites, "Nobody has come from another website yet.");
    showRanking("countries", visits.countries, "Nothing yet.");
    showRanking("browsers", visits.browsers, "Nothing yet.");
    showRanking("systems", visits.systems, "Nothing yet.");
  }
  showChart("solved-chart", perDay.map((day) => [day.day, day.solved]));

  showTable("days", ["Day", "Page visits", "New people", "Solved answers"], perDay.map((day) => [
    niceDate(day.day),
    visits ? visits.days[day.day] || 0 : "–",
    day.new_people,
    day.solved,
  ]).reverse());
  showQuestions(solved, visits);
}

// For each question: how many opened it, and how many solved it.
function showQuestions(solved, visits) {
  const published = QUESTIONS.filter((question) => question.published !== false);
  showTable("questions", ["No.", "Question", "Opened", "Solved"], published.map(function (question, index) {
    const page = visits && visits.pages.find((item) => item.path.endsWith("/question.html?id=" + question.id));
    const row = solved.find((item) => item.question_id === question.id);
    return [index + 1, question.title, visits ? (page ? page.count : 0) : "–", row ? row.solved : 0];
  }));
}

function niceDate(day) {
  return new Date(day + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function makeElement(type, text, className = "") {
  const element = document.createElement(type);
  element.textContent = text;
  element.className = className;
  return element;
}

function showNumbers(numbers) {
  byId("numbers").textContent = "";
  for (const [number, meaning] of numbers) {
    const item = document.createElement("li");
    item.append(makeElement("strong", number), " " + meaning);
    byId("numbers").append(item);
  }
}

// One bar for each day. Pointing at a bar shows its number.
function showChart(id, days) {
  const most = Math.max(...days.map(([day, number]) => number));
  const summary = most === 0 ? "Nothing yet." : "Most in one day: " + most;
  const label = makeElement("p", summary, "chart-label");

  const bars = makeElement("div", "", "bars");
  for (const [day, number] of days) {
    const slot = makeElement("div", "", "slot");
    const bar = makeElement("div", "", "bar");
    bar.style.height = (most ? (number / most) * 100 : 0) + "%";
    slot.append(bar);
    slot.onpointerenter = () => (label.textContent = niceDate(day) + ": " + number);
    bars.append(slot);
  }
  bars.onpointerleave = () => (label.textContent = summary);

  const dates = makeElement("div", "", "dates");
  dates.append(makeElement("span", niceDate(days[0][0])), makeElement("span", "Today"));
  byId(id).replaceChildren(label, bars, dates);
}

// A list with the biggest first, and a thin bar to compare them.
function showRanking(id, items, emptyText) {
  const list = byId(id);
  list.textContent = items.length === 0 ? emptyText : "";
  for (const item of items) {
    const row = document.createElement("li");
    const bar = makeElement("div", "", "rank-bar");
    bar.style.width = (item.count / items[0].count) * 100 + "%";
    row.append(makeElement("span", item.name || "Not known"), makeElement("span", item.count), bar);
    list.append(row);
  }
}

function showTable(id, headings, rows) {
  const table = byId(id);
  table.textContent = "";
  addRow(table, "th", headings);
  for (const row of rows) addRow(table, "td", row);
}

function addRow(table, cellType, values) {
  const row = document.createElement("tr");
  for (const value of values) row.append(makeElement(cellType, value));
  table.append(row);
}
