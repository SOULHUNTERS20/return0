// The leaderboard page: choosing a display name, and the three tables.

const ROWS_SHOWN = 50;

function byId(name) {
  return document.getElementById(name);
}

loadAccount().then(start);

async function start() {
  if (!user) {
    byId("message").textContent = "Log in to see who is on top this week, and to get your own place.";
    return;
  }
  byId("name-form").onsubmit = function (event) {
    event.preventDefault(); // stop the browser from reloading the page
    saveName(byId("name").value.trim());
  };
  byId("leave").onclick = () => saveName(null);

  const worked = (await loadName()) && (await loadBoard());
  if (worked) {
    byId("message").textContent = "";
    byId("board").hidden = false;
  } else {
    byId("message").textContent = "The leaderboard could not be loaded. Refresh the page to try again.";
    byId("message").className = "fail";
  }
}

// ---------- Display name ----------

async function loadName() {
  const { data, error } = await db.from("profiles").select("display_name").eq("id", user.id).single();
  if (error) return false;
  showName(data.display_name);
  // People who already chose a name want to see the scores first, so the name box goes below.
  byId("board").classList.toggle("joined", Boolean(data.display_name));
  return true;
}

function showName(name) {
  byId("name").value = name || "";
  byId("leave").hidden = !name; // only useful if they are on the leaderboard
}

function showNameStatus(text, className) {
  byId("name-status").textContent = text;
  byId("name-status").className = className;
}

// A name of null takes the person off the leaderboard.
async function saveName(name) {
  const { error } = await db.from("profiles").update({ display_name: name }).eq("id", user.id);

  // The database checks the name. These codes say which rule was broken.
  if (error && error.code === "23505") {
    showNameStatus("Someone already uses this name. Try another one.", "fail");
  } else if (error && error.code === "23514") {
    showNameStatus("Use 3 to 20 letters, numbers, single spaces or _.", "fail");
  } else if (error) {
    showNameStatus("The name could not be saved. Please try again.", "fail");
  } else {
    showName(name);
    if (!name) {
      showNameStatus("You are off the leaderboard. Your solved questions are safe.", "pass");
    } else if (getSolved().length === 0) {
      showNameStatus("Saved. You will appear here after you solve a question.", "pass");
    } else {
      showNameStatus("Saved.", "pass");
    }
    await loadBoard();
  }
}

// ---------- Tables ----------

async function loadBoard() {
  // This runs the get_leaderboard function in database-leaderboard.sql.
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

    const name = person.display_name + (person.is_me ? " (you)" : "");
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
