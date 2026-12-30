// The "Statistics" part of the admin page.
// admin.js starts it, after the database has said that this person is the admin.

// The big numbers at the top
async function showStats() {
  // This runs the admin_get_stats function in database-admin-stats.sql.
  const { data, error } = await db.rpc("admin_get_stats").single();
  if (error) {
    byId("stats-status").textContent = "The statistics could not be loaded. Refresh the page to try again.";
    byId("stats-status").className = "fail";
    return;
  }

  const numbers = [
    [data.people, "people logged in"],
    [data.solvers, "people solved something"],
    [data.solved, "solved answers"],
    [data.new_people, "new people in 7 days"],
    [data.active_people, "active people in 7 days"],
    [data.solved_lately, "answers in 7 days"],
  ];
  for (const [number, meaning] of numbers) {
    const item = document.createElement("li");
    const big = document.createElement("strong");
    big.textContent = number;
    item.append(big, " " + meaning);
    byId("stats").append(item);
  }
}

// How many people solved each question. It counts the answers that admin.js already loaded.
function showQuestionStats() {
  const table = byId("question-stats");
  table.textContent = "";
  addStatsRow(table, "th", ["No.", "Question", "Solved by"]);

  const published = QUESTIONS.filter((question) => question.published !== false);
  published.forEach(function (question, index) {
    const solved = answers.filter((answer) => answer.question_id === question.id && answer.check_result !== "failed");
    addStatsRow(table, "td", [index + 1, question.title, solved.length]);
  });
}

function addStatsRow(table, cellType, values) {
  const row = document.createElement("tr");
  for (const value of values) {
    const cell = document.createElement(cellType);
    cell.textContent = value;
    row.append(cell);
  }
  table.append(row);
}
