// Builds the list of questions on the home page.

const list = document.getElementById("list");
const solved = getSolved();
let lastTopic = "";
let topicList;

for (const question of QUESTIONS) {
  // Start a new heading whenever the topic changes.
  if (question.topic !== lastTopic) {
    lastTopic = question.topic;
    const heading = document.createElement("h2");
    heading.textContent = question.topic;
    topicList = document.createElement("ul");
    list.append(heading, topicList);
  }

  const link = document.createElement("a");
  link.href = "question.html?id=" + question.id;
  link.textContent = question.title;

  const item = document.createElement("li");
  item.append(link);

  if (solved.includes(question.id)) {
    const mark = document.createElement("span");
    mark.className = "pass";
    mark.textContent = "✓ Solved";
    item.append(mark);
  }
  topicList.append(item);
}

const solvedCount = QUESTIONS.filter((question) => solved.includes(question.id)).length;
document.getElementById("count").textContent = solvedCount + " of " + QUESTIONS.length + " solved";
