// The page where the admin adds and edits questions.
// As on the admin page, the database refuses changes from anyone else.

let current = null;     // the saved question being edited, or null for a new one
let checkedTests = "";  // the tests that my solution last passed
let changed = false;    // true if something is not saved yet

function byId(name) {
  return document.getElementById(name);
}

function show(name, text, className = "") {
  byId(name).textContent = text;
  byId(name).className = className;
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
  // Never edit the backup copy: it may be older than the database.
  if (error || !(await loadQuestions())) {
    show("message", "The questions could not be loaded. Refresh the page to try again.", "fail");
    return;
  }

  show("message", "");
  byId("form").hidden = false;
  showChoices();
  openQuestion(null);

  byId("choose").onchange = changeQuestion;
  byId("add-test").onclick = () => { addTest({ input: "", output: "" }); changed = true; };
  byId("check").onclick = checkSolution;
  byId("form").onsubmit = save;
  byId("form").oninput = (event) => {
    if (event.target.id !== "choose" && event.target.id !== "solution") changed = true;
  };
  // Ask before leaving the page with unsaved work.
  window.onbeforeunload = () => (changed ? false : undefined);

  loadCompiler((percent) => show("check-status", "Loading the C compiler: " + percent + "%"))
    .then(() => {
      show("check-status", "");
      byId("check").disabled = false;
    })
    .catch(() => show("check-status", "The compiler did not load. Refresh the page to try again.", "fail"));
}

// ---------- Choosing a question ----------

function showChoices() {
  byId("choose").textContent = "";
  byId("choose").append(new Option("+ New question", ""));
  for (const question of QUESTIONS) {
    byId("choose").append(new Option(question.title + (question.published ? "" : " (draft)"), question.id));
  }

  byId("topics").textContent = "";
  for (const topic of new Set(QUESTIONS.map((question) => question.topic))) {
    byId("topics").append(new Option(topic));
  }
}

function changeQuestion() {
  if (changed && !confirm("Leave this question without saving your changes?")) {
    byId("choose").value = current ? current.id : "";
    return;
  }
  openQuestion(QUESTIONS.find((question) => question.id === byId("choose").value) || null);
}

// Fills the form. null means a new, empty question.
function openQuestion(question) {
  current = question;
  changed = false;
  checkedTests = "";

  byId("choose").value = question ? question.id : "";
  byId("title").value = question ? question.title : "";
  byId("topic").value = question ? question.topic : "";
  byId("text").value = question ? question.text : "";
  byId("input-info").value = question ? question.input : "";
  byId("output-info").value = question ? question.output : "";
  byId("published").checked = question ? question.published : false;
  byId("solution").value = "";
  byId("check-details").hidden = true;
  show("check-status", "");
  show("save-status", "");
  showLink();

  byId("tests").textContent = "";
  const tests = question ? question.tests : [{ input: "", output: "" }, { input: "", output: "" }, { input: "", output: "" }];
  tests.forEach(addTest);
}

function showLink() {
  byId("open-question").hidden = !current;
  if (current) byId("open-question").href = "question.html?id=" + current.id;
}

// ---------- Tests ----------

function addTest(test) {
  const row = document.createElement("div");
  row.className = "test-row";
  row.append(makeBox("Input", test.input), makeBox("Correct output", test.output));

  const remove = document.createElement("button");
  remove.type = "button";
  remove.textContent = "Remove";
  remove.onclick = () => { row.remove(); changed = true; };
  row.append(remove);
  byId("tests").append(row);
}

function makeBox(name, value) {
  const label = document.createElement("label");
  const box = document.createElement("textarea");
  box.className = "code";
  box.rows = 3;
  box.spellcheck = false;
  box.value = value;
  label.append(name, box);
  return label;
}

function readTests() {
  return [...byId("tests").children].map((row) => {
    const [input, output] = row.querySelectorAll("textarea");
    return { input: input.value, output: cleanOutput(output.value) };
  });
}

// Turns tests into one piece of text, so two lists are easy to compare.
function testsAsText(tests) {
  return JSON.stringify(tests.map((test) => [test.input, test.output]));
}

// Gives back a message if the tests can't be used, or "" if they are fine.
function problemWithTests(tests) {
  if (tests.length === 0) return "Add at least one test.";
  if (tests.length > 20) return "Use 20 tests or fewer.";
  const empty = tests.findIndex((test) => test.output === "");
  if (empty >= 0) return "Test " + (empty + 1) + " has no correct output. Fill it in or remove the test.";
  return "";
}

// Compiles my solution and runs it on every test.
async function checkSolution() {
  const tests = readTests();
  const problem = problemWithTests(tests);
  byId("check-details").hidden = true;
  if (problem) {
    show("check-status", problem, "fail");
    return;
  }

  byId("check").disabled = true;
  show("check-status", "Checking...");
  const failures = [];
  const { program, messages } = await compileC(byId("solution").value);
  if (program) {
    for (let i = 0; i < tests.length; i++) {
      const result = await runTest(program, tests[i]);
      if (!result.passed) {
        failures.push("Test " + (i + 1) + " expects:\n" + tests[i].output + "\n\nYour solution printed:\n" + (result.output || "(nothing)") + "\n" + result.problem);
      }
    }
  }
  byId("check").disabled = false;

  if (!program) {
    show("check-status", "Your solution has an error.", "fail");
    showDetails(messages);
  } else if (failures.length > 0) {
    show("check-status", failures.length + " of " + tests.length + " tests failed. Is the solution wrong, or the test?", "fail");
    showDetails(failures.join("\n\n"));
  } else {
    checkedTests = testsAsText(tests);
    show("check-status", "Your solution passes all " + tests.length + " tests.", "pass");
  }
}

function showDetails(text) {
  byId("check-details").textContent = text;
  byId("check-details").hidden = false;
}

// ---------- Saving ----------

// "Seat chart" becomes "seat-chart". This is used in the question's address.
function makeId(title) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

async function save(event) {
  event.preventDefault(); // don't reload the page

  const tests = readTests();
  const question = {
    title: byId("title").value.trim(),
    topic: byId("topic").value.trim(),
    text: byId("text").value.trim(),
    input: byId("input-info").value.trim(),
    output: byId("output-info").value.trim(),
    tests: tests,
    published: byId("published").checked,
  };

  const id = current ? current.id : makeId(question.title);
  if (!id) {
    show("save-status", "The title needs at least one English letter or number.", "fail");
    return;
  }
  const problem = problemWithTests(tests);
  if (problem) {
    show("save-status", problem, "fail");
    return;
  }

  // Students must never get a wrong test, so published tests need a solution that passes them.
  const testsChanged = !current || testsAsText(tests) !== testsAsText(current.tests);
  const alreadyChecked = current && current.published && !testsChanged;
  if (question.published && !alreadyChecked && checkedTests !== testsAsText(tests)) {
    show("save-status", "Before publishing, check your solution with these tests. Or untick Published to save a draft.", "fail");
    return;
  }

  byId("save").disabled = true;
  show("save-status", "Saving...");
  const request = current
    ? db.from("questions").update(question).eq("id", id)
    : db.from("questions").insert({ id: id, ...question });
  const { data, error } = await request.select("id").abortSignal(AbortSignal.timeout(10000));
  byId("save").disabled = false;

  if (error && error.code === "23505") {
    show("save-status", "Another question already has this title. Choose a different one.", "fail");
    return;
  }
  if (error || data.length === 0) {
    show("save-status", "Not saved. Check your internet and try again. Your text is still here.", "fail");
    return;
  }

  // Keep our list the same as the database.
  const wasPublished = current && current.published;
  if (current) {
    Object.assign(current, question);
  } else {
    current = { id: id, ...question };
    QUESTIONS.push(current);
  }
  changed = false;
  showChoices();
  byId("choose").value = id;
  showLink();

  let text = question.published ? "Saved. Students can see it now." : "Saved as a draft. Only you can see it.";
  if (wasPublished && testsChanged) text += ' The tests changed, so open "Check answers" and press "Check everything again".';
  show("save-status", text, "pass");
}
