// The profile page: the username, the display name, scores and solved questions.

function byId(name) {
  return document.getElementById(name);
}

function show(id, text, className) {
  byId(id).textContent = text;
  byId(id).className = className;
}

Promise.all([loadAccount(), loadQuestions()]).then(start);

function start() {
  if (!user) {
    byId("message").textContent = "Log in to see your profile.";
    byId("login").hidden = !db;
    byId("login").onclick = logIn; // in account.js
    return;
  }
  if (!profile || accountProblem) {
    show("message", "Your profile could not be loaded. Refresh the page to try again.", "fail");
    return;
  }
  byId("message").textContent = "";

  byId("username-form").onsubmit = function (event) {
    event.preventDefault(); // stop the browser from reloading the page
    saveUsername(byId("username").value.trim().toLowerCase());
  };
  byId("name-form").onsubmit = function (event) {
    event.preventDefault();
    saveName(byId("name").value.trim());
  };
  byId("leave").onclick = () => saveName(null);
  showProfile();
}

function showProfile() {
  showAccount(); // the name at the top of the page, in account.js

  // First the username. Everything else comes after it.
  byId("username-form").hidden = Boolean(profile.username);
  byId("profile").hidden = !profile.username;
  if (!profile.username) return;

  byId("heading").textContent = fullName(profile);
  showNameForm();
  showSolved();
  showScores();
}

// ---------- Names ----------

function showNameForm() {
  const lockedUntil = new Date(profile.name_locked_until || 0);
  const locked = lockedUntil > new Date();

  byId("name").value = profile.display_name || profile.last_display_name || "";
  byId("name").readOnly = locked;
  // Someone who left the leaderboard may still come back with their last name, if they have one.
  byId("save-name").disabled = locked && (Boolean(profile.display_name) || !profile.last_display_name);
  byId("leave").hidden = !profile.display_name; // only useful if they are on the leaderboard

  const date = lockedUntil.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  byId("name-limit").textContent = locked
    ? "You can change it again on " + date + "."
    : "You can change it once a month.";
}

async function saveUsername(username) {
  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    show("username-status", "Use 3 to 20 small letters, numbers or _. No spaces.", "fail");
    return;
  }
  if (!confirm('Your username will be "' + username + '" forever. Is it right?')) return;

  // This runs the choose_username function in database-usernames.sql.
  const { error } = await db.rpc("choose_username", { new_username: username });
  if (error && error.code === "23505") {
    show("username-status", "Someone already uses this username. Try another one.", "fail");
  } else if (error && error.code === "42501") {
    show("username-status", "You already have a username. Refresh the page to see it.", "fail");
  } else if (error) {
    show("username-status", "The username could not be saved. Please try again.", "fail");
  } else {
    profile.username = username;
    showProfile();
  }
}

// A name of null takes the person off the leaderboard.
async function saveName(name) {
  show("name-status", "", ""); // clear the old message
  const last = profile.last_display_name;
  if (name && last && name !== last) {
    if (!confirm('Change your display name to "' + name + '"? You can\'t change it again for a month.')) return;
  }

  // The database gives back the changed profile, with the new date.
  const { data, error } = await db
    .from("profiles")
    .update({ display_name: name })
    .eq("id", user.id)
    .select(PROFILE_COLUMNS)
    .single();

  // The database checks the name. These codes say which rule was broken.
  if (error && error.code === "23505") {
    show("name-status", "Someone already uses this name. Try another one.", "fail");
  } else if (error && error.code === "23514") {
    show("name-status", "Use 3 to 20 letters, numbers, single spaces or _.", "fail");
  } else if (error && error.code === "P0001") {
    show("name-status", "You already changed your name this month. Refresh the page to see when you can change it again.", "fail");
  } else if (error) {
    show("name-status", "The name could not be saved. Please try again.", "fail");
  } else {
    profile = data;
    showProfile();
    if (name) show("name-status", "Saved.", "pass");
    else show("name-status", "You are off the leaderboard. Your solved questions are safe.", "pass");
  }
}

// ---------- Scores and solved questions ----------

function solvedQuestions() {
  const solved = getSolved();
  return QUESTIONS.filter((question) => solved.includes(question.id));
}

function showSolved() {
  const list = byId("solved");
  list.textContent = "";
  for (const question of solvedQuestions()) {
    const link = document.createElement("a");
    link.textContent = question.title;
    link.href = "question.html?id=" + question.id;
    const item = document.createElement("li");
    item.append(link);
    list.append(item);
  }
  if (list.children.length === 0) list.textContent = "None yet. Solve one and it will show up here.";
}

async function showScores() {
  const scores = [[solvedQuestions().length, "solved"]];

  // The weekly numbers come from the leaderboard, so only people on it have them.
  if (profile.display_name) {
    const { data } = await db.rpc("get_leaderboard");
    const me = data && data.find((person) => person.is_me);
    if (me) scores.push([me.this_week, "this week"], [me.streak, "week streak"]);
  }

  const list = byId("scores");
  list.textContent = "";
  for (const [number, meaning] of scores) {
    const item = document.createElement("li");
    const big = document.createElement("strong");
    big.textContent = number;
    item.append(big, " " + meaning);
    list.append(item);
  }
}
