// The admin page: runs every saved answer again and saves whether it passed.
//
// Hiding this page would not protect anything, because anyone can read this file.
// The database does the protecting: its admin functions refuse everyone else.

const PAGE_SIZE = 500; // the database sends at most 1000 rows at a time

let answers = []; // every saved answer

function byId(name) {
  return document.getElementById(name);
}

function showMessage(text, className = "") {
  byId("message").textContent = text;
  byId("message").className = className;
}

loadAccount().then(start);

async function start() {
  if (!user) {
    showMessage("Log in with the admin account.");
    return;
  }
  const { data: isAdmin, error } = await db.rpc("is_admin");
  if (error) {
    showMessage("Could not reach the database. Refresh the page to try again.", "fail");
    return;
  }
  if (!isAdmin) {
    showMessage("This page is only for the admin.");
    return;
  }

  byId("check-new").onclick = () => check(false);
  byId("check-all").onclick = () => check(true);
  setButtons(false);
  byId("admin-area").hidden = false;
  localStorage.setItem("return0-dont-count", "yes"); // visits.js stops counting this browser
  // These two work by themselves, so we don't wait for them.
  showStats(); // in admin-stats.js
  startNames(); // in admin-names.js

  try {
    await loadLatestQuestions();
    await loadAnswers();
    showAnswers();
    await loadCompiler((percent) => showMessage("Loading the C compiler: " + percent + "%"));
    showMessage("Ready.");
    setButtons(true);
  } catch (problem) {
    showMessage("Something could not be loaded. Refresh the page to try again.", "fail");
  }
}

function setButtons(on) {
  byId("check-new").disabled = !on;
  byId("check-all").disabled = !on;
}

// Never check with the backup questions. Their tests may be old, which would be unfair.
async function loadLatestQuestions() {
  if (!(await loadQuestions())) throw new Error("The questions could not be loaded.");
}

// Gets all answers, 500 at a time.
async function loadAnswers() {
  answers = [];
  let page;
  do {
    const { data, error } = await db
      .rpc("admin_get_submissions")
      .order("user_id")
      .order("question_id")
      .range(answers.length, answers.length + PAGE_SIZE - 1);
    if (error) throw error;
    page = data;
    answers.push(...page);
  } while (page.length === PAGE_SIZE);
}

// ---------- Checking ----------

async function check(everything) {
  setButtons(false);
  try {
    await loadLatestQuestions(); // the tests may have been edited
    await loadAnswers(); // there may be new ones since the page opened
    const waiting = answers.filter((answer) => everything || !answer.check_result);

    for (let i = 0; i < waiting.length; i++) {
      showMessage("Checking " + (i + 1) + " of " + waiting.length + "...");
      const answer = waiting[i];

      let result = await checkAnswer(answer);
      // Be fair: a slow moment on this computer could cause a failure, so try once more.
      if (result === "failed") result = await checkAnswer(answer);

      if (result === "unknown") {
        answer.unknown = true;
      } else {
        await saveResult(answer, result);
      }
      showAnswers();
    }
    showMessage("Done. Checked " + waiting.length + ".", "pass");
  } catch (problem) {
    showMessage("Stopped, because the database could not be reached. Finished results are saved.", "fail");
  }
  showAnswers();
  setButtons(true);
}

// Gives back "passed", "failed", or "unknown" if the problem was ours and not the student's.
async function checkAnswer(answer) {
  const question = QUESTIONS.find((item) => item.id === answer.question_id);
  if (!question) return "unknown";

  const { program, broken } = await compileC(answer.code);
  if (broken) return "unknown";
  if (!program) return "failed"; // the code does not even compile

  for (const test of question.tests) {
    const result = await runTest(program, test);
    if (result.broken) return "unknown";
    if (!result.passed) return "failed";
  }
  return "passed";
}

async function saveResult(answer, result) {
  const { error } = await db.rpc("admin_save_check", {
    for_user: answer.user_id,
    for_question: answer.question_id,
    checked_code: answer.code,
    passed: result === "passed",
  });
  if (error) throw error;
  answer.check_result = result;
}

// ---------- Showing the results ----------

function showAnswers() {
  const count = (result) => answers.filter((answer) => answer.check_result === result).length;
  byId("counts").textContent =
    answers.length + " answers: " + count("passed") + " passed, " + count("failed") + " failed, " + count(null) + " not checked";

  showList("failed", answers.filter((answer) => answer.check_result === "failed"));
  showList("unknown", answers.filter((answer) => answer.unknown));
  showQuestionStats(); // in admin-stats.js
}

// Each answer is one line that opens to show the code.
// textContent shows the code as plain text, so nothing a student writes can run on this page.
function showList(id, list) {
  byId(id).textContent = list.length === 0 ? "None." : "";
  for (const answer of list) {
    const line = document.createElement("summary");
    line.textContent = (answer.display_name || "No name, id " + answer.user_id) + ": " + answer.question_id;
    const code = document.createElement("pre");
    code.textContent = answer.code;
    const item = document.createElement("details");
    item.append(line, code);
    byId(id).append(item);
  }
}
