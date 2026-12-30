// The leaderboard page: three tables of names and scores.

const ROWS_SHOWN = 50;

function byId(name) {
  return document.getElementById(name);
}

loadAccount().then(start);

async function start() {
  if (!user) {
    byId("message").textContent = "Log in to see who is on top this week, and to get your own place.";
    byId("login").hidden = !db;
    byId("login").onclick = logIn; // in account.js
    return;
  }
  if (await loadBoard()) {
    byId("join").hidden = !profile || Boolean(profile.display_name);
    byId("message").textContent = "";
    byId("board").hidden = false;
  } else {
    byId("message").textContent = "The leaderboard could not be loaded. Refresh the page to try again.";
    byId("message").className = "fail";
  }
}

// ---------- Tables ----------

async function loadBoard() {
  // This runs the get_leaderboard function in database-usernames.sql.
  const { data, error } = await db.rpc("get_leaderboard");
  if (error) return false;

  for (const person of data) {
    person.improvement = person.this_week - person.last_week;
  }
  // Someone's first week isn't an improvement, so they need an earlier solved question.
  const returning = data.filter((person) => person.total > person.this_week);

  showTable("week", data, "this_week", ["Solved"], (person) => [person.this_week]);
  showTable("improved", returning, "improvement", ["Last week", "This week", "Change"], (person) => [
    person.last_week,
    person.this_week,
    "+" + person.improvement,
  ]);
  showTable("total", data, "total", ["Solved", "Streak"], (person) => [person.total, weeks(person.streak)]);
  return true;
}

function weeks(number) {
  return number + (number === 1 ? " week" : " weeks");
}

// Builds one table, highest score first.
//   scoreName   which number to sort by, for example "total"
//   headings    the columns after Rank and Name
//   getColumns  gives back the values for those columns
function showTable(id, everyone, scoreName, headings, getColumns) {
  const people = everyone.filter((person) => person[scoreName] > 0);
  people.sort((a, b) => b[scoreName] - a[scoreName] || a.display_name.localeCompare(b.display_name));

  const area = byId(id);
  area.textContent = "";
  if (people.length === 0) {
    area.textContent = "Nobody yet.";
    return;
  }

  const table = document.createElement("table");
  addRow(table, "th", ["Rank", "Name", ...headings]);

  let rank = 0;
  people.forEach(function (person, index) {
    // People with the same score share a rank: 1, 1, 3.
    if (index === 0 || person[scoreName] !== people[index - 1][scoreName]) rank = index + 1;

    // Show the top 50, and always show the student their own row.
    if (index >= ROWS_SHOWN && !person.is_me) return;

    const name = fullName(person) + (person.is_me ? " · you" : "");
    const row = addRow(table, "td", [rank, name, ...getColumns(person)]);
    if (rank === 1) row.classList.add("first");
    if (person.is_me) row.classList.add("me");
  });
  area.append(table);
}

function addRow(table, cellType, values) {
  const row = document.createElement("tr");
  for (const value of values) {
    const cell = document.createElement(cellType);
    cell.textContent = value;
    row.append(cell);
  }
  table.append(row);
  return row;
}
