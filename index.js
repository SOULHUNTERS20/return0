// Builds the list of questions on the home page.

const list = document.getElementById("list");
const note = document.getElementById("account-note");

Promise.all([loadAccount(), loadQuestions()]).then(showList);

function showList() {
  const solved = getSolved();
  const guestSolved = getGuestSolved();
  const topicLists = {}; // one list for each topic, like { "Loops": <ul> }
  const questions = QUESTIONS.filter((question) => question.published !== false); // the admin also gets drafts
  list.textContent = "";

  for (const question of questions) {
    // Make a heading and a list the first time we see a topic.
    if (!topicLists[question.topic]) {
      const heading = document.createElement("h2");
      heading.textContent = question.topic;
      topicLists[question.topic] = document.createElement("ul");
      list.append(heading, topicLists[question.topic]);
    }

    const link = document.createElement("a");
    link.href = "question.html?id=" + question.id;
    link.textContent = question.title;

    const mark = document.createElement("span");
    if (solved.includes(question.id)) {
      mark.className = "pass";
      mark.textContent = "✓ Solved";
    } else if (failedAnswers[question.id]) {
      mark.className = "fail";
      mark.textContent = "Failed a recheck. Submit again.";
    } else if (user && guestSolved.includes(question.id)) {
      // Solved in this browser before logging in, so the account doesn't have it.
      mark.textContent = "Submit again to save";
    }

    const item = document.createElement("li");
    item.append(link, mark);
    topicLists[question.topic].append(item);
  }

  // If the account could not be loaded, we don't know the real count, so show nothing.
  const countKnown = !(user && accountProblem);
  const solvedCount = questions.filter((question) => solved.includes(question.id)).length;
  document.getElementById("count").textContent = !countKnown ? "" : solvedCount + " of " + questions.length + " solved";

  if (accountProblem) {
    note.textContent = accountProblem;
    note.className = "fail";
  } else if (db && !user) {
    note.textContent = "Log in to keep your solved questions on any computer. Without login, they stay only in this browser.";
  }
}
