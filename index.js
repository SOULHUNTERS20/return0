// Builds the list of questions on the home page.

const list = document.getElementById("list");
const note = document.getElementById("account-note");

// Supabase keeps the login in this browser. If there is none, this is a visitor, so show
// their version straight away. Then the page doesn't jump when the rest has loaded.
// (Coming back from Google, the address has a ?code= and the login is saved a moment later.)
const maybeLoggedIn =
  new URLSearchParams(location.search).has("code") ||
  Object.keys(localStorage).some((key) => key.endsWith("-auth-token"));
if (db && !maybeLoggedIn) {
  showLogin();
  document.getElementById("demo").hidden = getGuestSolved().length > 0;
}

Promise.all([loadAccount(), loadQuestions()]).then(showList);

function showLogin() {
  const login = document.getElementById("hero-login");
  login.onclick = logIn; // in account.js
  login.hidden = false;
  document.getElementById("perks").hidden = false;
}

function showList() {
  const questions = QUESTIONS.filter((question) => question.published !== false); // the admin also gets drafts
  const solved = getSolved();
  const topics = {}; // the questions of each topic, like { "Loops": [question, question] }

  questions.forEach(function (question, index) {
    question.number = index + 1;
    question.state = getState(question.id, solved);
    if (!topics[question.topic]) topics[question.topic] = [];
    topics[question.topic].push(question);
  });

  list.textContent = "";
  for (const topic in topics) {
    list.append(makeTopic(topic, topics[topic]));
    document.getElementById("topic-links").append(makeTopicLink(topic));
  }

  if (accountProblem) {
    note.textContent = accountProblem;
    note.className = "fail";
  } else if (db && !user) {
    showLogin();
  }

  // If the account could not be loaded, we don't know the real progress, so don't show any.
  if (user && accountProblem) return;
  showProgress(questions, topics);
}

// Gives back "solved", "failed" (failed a recheck), "unsaved" or "new".
function getState(id, solved) {
  if (solved.includes(id)) return "solved";
  if (failedAnswers[id]) return "failed";
  // Solved in this browser before logging in, so the account doesn't have it.
  if (user && getGuestSolved().includes(id)) return "unsaved";
  return "new";
}

const MARKS = {
  solved: "✓ Solved",
  failed: "Failed a recheck. Submit again.",
  unsaved: "Submit again to save",
  new: "",
};

function countSolved(questions) {
  return questions.filter((question) => question.state === "solved").length + " of " + questions.length + " solved";
}

function makeElement(type, text, className = "") {
  const element = document.createElement(type);
  element.textContent = text;
  element.className = className;
  return element;
}

function makeLink(question, text) {
  const link = makeElement("a", text);
  link.href = "question.html?id=" + question.id;
  return link;
}

// A link that jumps down to a topic. "If-else" gets the address #topic-if-else.
function makeTopicLink(topic) {
  const link = makeElement("a", topic);
  link.href = "#" + topicId(topic);
  return link;
}

function topicId(topic) {
  return "topic-" + topic.toLowerCase().replaceAll(" ", "-");
}

// One topic: its name on the left, its questions on the right.
function makeTopic(name, questions) {
  const about = document.createElement("div");
  about.append(makeElement("h2", name));
  if (!(user && accountProblem)) {
    const allSolved = questions.every((question) => question.state === "solved");
    about.append(makeElement("p", allSolved ? "✓ All solved" : countSolved(questions), allSolved ? "complete" : ""));
  }

  const items = document.createElement("ul");
  for (const question of questions) {
    const markColour = { solved: "pass", failed: "fail" }[question.state] || "";
    const item = document.createElement("li");
    item.append(
      makeElement("span", question.number, "number"),
      makeLink(question, question.title),
      makeElement("span", MARKS[question.state], "mark " + markColour)
    );
    items.append(item);
  }

  const section = makeElement("section", "", "topic");
  section.id = topicId(name);
  section.append(about, items);
  return section;
}

// The top of the page: a button to the next question, and a bar for each topic (or the demo).
function showProgress(questions, topics) {
  const started = questions.some((question) => question.state !== "new");
  document.getElementById("board").hidden = !started;
  document.getElementById("demo").hidden = started;
  document.getElementById("count").textContent = countSolved(questions);

  const progress = document.getElementById("progress");
  for (const topic in topics) {
    const solved = topics[topic].filter((question) => question.state === "solved").length;
    const bar = document.createElement("progress");
    bar.max = topics[topic].length;
    bar.value = solved;
    bar.setAttribute("aria-label", topic);
    progress.append(makeTopicLink(topic), bar, makeElement("span", solved + "/" + topics[topic].length));
  }

  const next = questions.find((question) => question.state !== "solved");
  if (next) {
    // Use the number, not the title: "Start with ID card" sounds like we want their ID card.
    const button = document.getElementById("next");
    button.textContent = (started ? "Continue to question " : "Start with question ") + next.number;
    button.href = "question.html?id=" + next.id;
    button.hidden = false;

    // For visitors, logging in is the main button and this one is the second choice.
    if (db && !user) {
      button.textContent = started ? "Continue without login" : "Try without login";
    } else {
      button.classList.add("main-button");
    }
  }
}
