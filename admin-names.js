// The "Change names" part of the admin page.
// admin.js starts it, after the database has said that this person is the admin.

let people = []; // everyone who has logged in

async function startNames() {
  byId("search").oninput = showPeople;
  byId("person").onchange = showPerson;
  byId("names-form").onsubmit = function (event) {
    event.preventDefault(); // stop the browser from reloading the page
    changeNames();
  };
  await loadPeople();
}

function showNamesStatus(text, className = "") {
  byId("names-status").textContent = text;
  byId("names-status").className = className;
}

// Gets everyone, 500 at a time. Gives back true if it worked.
async function loadPeople() {
  const everyone = [];
  let page;
  do {
    // These run the functions in database-admin-names.sql.
    const { data, error } = await db
      .rpc("admin_get_people")
      .order("username")
      .order("user_id")
      .range(everyone.length, everyone.length + PAGE_SIZE - 1);
    if (error) {
      showNamesStatus("The list of people could not be loaded. Refresh the page to try again.", "fail");
      return false;
    }
    page = data;
    everyone.push(...page);
  } while (page.length === PAGE_SIZE);

  people = everyone;
  showPeople();
  return true;
}

// Fills the list with the people that match the search box.
function showPeople() {
  const search = byId("search").value.trim().toLowerCase();
  const chosen = byId("person").value;
  const list = byId("person");
  list.textContent = "";
  list.append(new Option("Choose a person", ""));

  for (const person of people) {
    const name = fullName(person) || "No name yet, id " + person.user_id.slice(0, 8);
    if (!name.toLowerCase().includes(search)) continue;
    list.append(new Option(name + ", " + person.solved + " solved", person.user_id));
  }
  list.value = chosen;
  if (list.value !== chosen) list.value = ""; // the search hides the person who was chosen
  showPerson();
}

function chosenPerson() {
  return people.find((person) => person.user_id === byId("person").value);
}

function showPerson() {
  const person = chosenPerson();
  byId("names-form").hidden = !person;
  showNamesStatus("");
  if (!person) return;
  byId("new-username").value = person.username || "";
  byId("new-name").value = person.display_name || "";
}

async function changeNames() {
  showNamesStatus(""); // clear the old message
  const person = chosenPerson();
  const username = byId("new-username").value.trim().toLowerCase() || null;
  const name = byId("new-name").value.trim() || null;

  if (person.username && !username) {
    showNamesStatus("The username can't be empty.", "fail");
    return;
  }
  if (username === person.username && name === person.display_name) {
    showNamesStatus("Nothing to change.");
    return;
  }
  const before = fullName(person) || "No name yet";
  const after = fullName({ username: username, display_name: name }) || "No name";
  if (!confirm("Change " + before + " to " + after + "?")) return;

  byId("save-names").disabled = true;
  const { error } = await db.rpc("admin_change_names", {
    for_user: person.user_id,
    new_username: username,
    new_display_name: name,
  });
  byId("save-names").disabled = false;

  // The database checks the names. These codes say which rule was broken.
  if (error && error.code === "23505") {
    showNamesStatus("Someone else already has this username or display name.", "fail");
  } else if (error && error.code === "23514") {
    showNamesStatus("Use 3 to 20 letters, numbers or _. Only the display name can have spaces.", "fail");
  } else if (error) {
    showNamesStatus("The names could not be saved. Please try again.", "fail");
  } else {
    byId("search").value = ""; // the new name may not match the search
    if (await loadPeople()) showNamesStatus("Saved.", "pass");
  }
}
