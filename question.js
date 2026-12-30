// Controls the question page: shows the question, and handles Run and Submit.

const START_CODE = `#include <stdio.h>

int main() {
    // Write your code here

    return 0;
}
`;

// The page address ends with ?id=canteen-bill, for example. Find that question.
const id = new URLSearchParams(location.search).get("id");
let question;

function byId(name) {
  return document.getElementById(name);
}

function showStatus(text, className = "") {
  byId("status").textContent = text;
  byId("status").className = className;
}

Promise.all([loadAccount(), loadQuestions()]).then(start);

function start([, fromDatabase]) {
  question = QUESTIONS.find((item) => item.id === id);
  if (!question) {
    byId("loading").textContent = fromDatabase
      ? "This question does not exist. Go back to All questions."
      : "This question could not be loaded. Refresh the page to try again.";
    return;
  }
  byId("loading").hidden = true;
  document.querySelector("main").hidden = false;
  showQuestion();
  startEditor();
}

function showQuestion() {
  document.title = question.title + " - return0";
  byId("topic").textContent = question.topic;
  byId("title").textContent = question.title;
  byId("text").textContent = question.text;
  byId("input-info").textContent = question.input;
  byId("output-info").textContent = question.output;
  byId("example-input").textContent = question.tests[0].input;
  byId("example-output").textContent = question.tests[0].output;
  byId("input").value = question.tests[0].input;
  byId("already").hidden = !getSolved().includes(id);
  showPlace();
}

// Shows "Question 3 of 15" and the links to the questions before and after it.
function showPlace() {
  const published = QUESTIONS.filter((item) => item.published !== false);
  const place = published.indexOf(question);
  if (place === -1) return; // a draft, which only the admin can see

  byId("place").textContent = "Question " + (place + 1) + " of " + published.length;
  showNeighbour("previous", published[place - 1]);
  showNeighbour("following", published[place + 1]);
}

function showNeighbour(name, other) {
  if (!other) return; // the first question has none before it, and the last has none after it
  byId(name).href = "question.html?id=" + other.id;
  byId(name).title = other.title;
  byId(name).hidden = false;
}

// Starts after we know who is logged in, so the right saved code is shown.
function startEditor() {
  const editor = CodeMirror(byId("editor"), {
    value: getSavedCode(id) || START_CODE,
    mode: "text/x-csrc",
    lineNumbers: true,
    indentUnit: 4,
    matchBrackets: true,
    autoCloseBrackets: true,
    screenReaderLabel: "C code",
    extraKeys: {
      "Ctrl-Enter": () => byId("run").click(),
      "Cmd-Enter": () => byId("run").click(),
      // Tab writes a space in the editor, so people who don't use a mouse need another way out.
      Esc: () => byId("input").focus(),
    },
  });
  editor.on("change", () => saveCode(id, editor.getValue()));

  byId("run").onclick = () => work(editor.getValue(), runOnce);
  byId("reset").onclick = function () {
    if (confirm("Remove your code and start again?")) editor.setValue(START_CODE);
  };
  byId("offer-login").onclick = logIn; // in account.js
  byId("submit").onclick = () => work(editor.getValue(), checkAllTests);

  showSolution(); // they may have solved it on an earlier day
  startReport(); // in report.js

  loadCompiler((percent) => showStatus("Loading the C compiler: " + percent + "% (slow only the first time)"))
    .then(() => {
      showStatus(accountProblem || "Ready.", accountProblem ? "fail" : "");
      setButtons(true);
    })
    .catch(() => showStatus("The compiler did not load. Check your internet and refresh the page.", "fail"));
}

function setButtons(on) {
  byId("run").disabled = !on;
  byId("submit").disabled = !on;
}

// Run and Submit both start the same way: clear old results, then compile.
// "nextStep" is what to do with the compiled program.
async function work(code, nextStep) {
  setButtons(false);
  byId("results").textContent = "";
  byId("output-area").hidden = true;
  byId("next").hidden = true;
  byId("login-offer").hidden = true;
  showStatus("Compiling...");

  const { program, messages } = await compileC(code);
  byId("messages").textContent = messages;
  byId("messages-area").hidden = messages === "";
  showExplanations(explainMessages(messages, code), !program); // in explain-errors.js

  if (program) {
    await nextStep(program, code);
  } else {
    showStatus("Your code has an error. See below.", "fail");
  }
  // On a small screen, make sure the lowest of these that is showing can be seen.
  const lowest = [byId("login-offer"), byId("next"), byId("status")].find((element) => !element.hidden);
  lowest.scrollIntoView({ block: "nearest" });
  setButtons(true);
}

// Shows what the compiler messages mean, in simple words.
function showExplanations(explanations, isError) {
  byId("explain-title").textContent = isError ? "What went wrong" : "Worth checking";
  byId("explain").textContent = "";
  for (const { line, text } of explanations) {
    const item = document.createElement("li");
    const place = document.createElement("strong");
    place.textContent = line ? "Line " + line + ": " : "";
    item.append(place, text);
    byId("explain").append(item);
  }
  byId("explain-area").hidden = explanations.length === 0;
}

async function runOnce(program) {
  showStatus("Running...");
  const result = await runC(program, byId("input").value);
  byId("output").textContent = result.output;
  byId("output-area").hidden = false;
  showStatus(result.problem || "Finished.", result.problem ? "fail" : "");
}

async function checkAllTests(program, code) {
  const total = question.tests.length;
  let passed = 0;

  for (let i = 0; i < total; i++) {
    showStatus("Checking test " + (i + 1) + " of " + total + "...");
    const test = question.tests[i];
    const result = await runTest(program, test);
    if (result.passed) passed++;
    byId("results").append(makeResult(i + 1, test, result, i + 1 - passed === 1));
  }

  if (passed === total) {
    showStatus("All tests passed. Saving...");
    const saved = await markSolved(id, code);
    if (saved) {
      showStatus("Solved! All " + total + " tests passed.", "pass");
      byId("already").hidden = false;
      showNext();
      showSolution();
      byId("login-offer").hidden = !db || Boolean(user); // only for people who are not logged in
      celebrate();
    } else {
      showStatus("All tests passed, but it could not be saved to your account. Press Submit to try again.", "fail");
    }
  } else {
    showStatus(passed + " of " + total + " tests passed.", "fail");
  }
}

// Shows a button to the next question that isn't solved yet.
function showNext() {
  const solved = getSolved();
  const place = QUESTIONS.indexOf(question);
  const inOrder = [...QUESTIONS.slice(place + 1), ...QUESTIONS.slice(0, place)]; // after the last one, start again
  const next = inOrder.find((item) => item.published !== false && !solved.includes(item.id));

  byId("next").textContent = next ? "Next: " + next.title + " →" : "You solved everything! See all questions →";
  byId("next").href = next ? "question.html?id=" + next.id : "index.html";
  byId("next").hidden = false;
}

// Shows the model solution to a logged-in student who has solved this question.
// The lock is in the database: before that, it doesn't send the solution at all.
async function showSolution() {
  if (!user || !savedAnswers[id]) return;
  const { data } = await db.from("solutions").select("code").eq("question_id", id).maybeSingle();
  if (!data) return; // this question has no model solution

  CodeMirror.runMode(data.code, "text/x-csrc", byId("solution")); // adds the colours
  byId("solution-area").hidden = false;
}

// Lets zeros fall down the page for a moment, because return 0 means success.
function celebrate() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return; // some people get dizzy from movement

  const party = document.createElement("div");
  party.className = "party";
  party.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 40; i++) {
    const zero = document.createElement("span");
    zero.textContent = "0";
    zero.style.left = Math.random() * 100 + "%";
    zero.style.fontSize = 18 + Math.random() * 34 + "px";
    zero.style.animationDelay = Math.random() * 0.7 + "s";
    party.append(zero);
  }
  document.body.append(party);
  setTimeout(() => party.remove(), 3000);
}

// Builds one line of the results. A failed test can be opened to see what went wrong.
// Only the first failed test starts open, so the list stays short.
function makeResult(number, test, result, isFirstFailed) {
  const item = document.createElement("li");
  if (result.passed) {
    item.append("Test " + number + " ", makeElement("strong", "✓ Passed", "pass"));
    return item;
  }

  const summary = document.createElement("summary");
  summary.append("Test " + number + " ", makeElement("strong", "✗ Failed", "fail"));

  const compare = makeElement("div", "", "compare"); // the two outputs next to each other
  compare.append(makeBox("Expected output", test.output), makeBox("Your output", result.output || "(nothing)"));

  const details = document.createElement("details");
  details.open = isFirstFailed;
  details.append(summary, makeBox("Input", test.input), compare);
  if (result.problem) details.append(makeElement("p", result.problem, "fail"));
  item.append(details);
  return item;
}

function makeBox(title, text) {
  const box = document.createElement("div");
  box.append(makeElement("h3", title), makeElement("pre", text));
  return box;
}

function makeElement(type, text, className = "") {
  const element = document.createElement(type);
  element.textContent = text;
  element.className = className;
  return element;
}
