// Remembers the student's work.
//   Unfinished code: always in this browser (localStorage).
//   Solved questions: in their account if logged in, otherwise in this browser.

const SOLVED_KEY = "return0-solved";

// Each account gets its own place, so students sharing a computer don't mix their code.
function codeKey(id) {
  if (user) return "return0-" + user.id + "-code-" + id;
  return "return0-code-" + id;
}

// Questions solved in this browser without logging in
function getGuestSolved() {
  return JSON.parse(localStorage.getItem(SOLVED_KEY) || "[]");
}

function getSolved() {
  return user ? Object.keys(savedAnswers) : getGuestSolved();
}

// Gives back true if it was saved.
async function markSolved(id, code) {
  if (user) {
    const saved = await saveAnswer(id, code);
    if (saved) removeGuestCopy(id, code);
    return saved;
  }

  const solved = getGuestSolved();
  if (!solved.includes(id)) {
    solved.push(id);
    localStorage.setItem(SOLVED_KEY, JSON.stringify(solved));
  }
  return true;
}

// The answer is now in the account, so forget the copy made before logging in.
// Otherwise it would still show after logging out, to whoever uses this computer next.
function removeGuestCopy(id, code) {
  const others = getGuestSolved().filter((solvedId) => solvedId !== id);
  localStorage.setItem(SOLVED_KEY, JSON.stringify(others));

  // Only remove the code if it is the same code. Different code may be someone's unfinished work.
  if (localStorage.getItem("return0-code-" + id) === code) {
    localStorage.removeItem("return0-code-" + id);
  }
}

// Looks for code in this order: this browser, the account, then work done before logging in.
function getSavedCode(id) {
  return localStorage.getItem(codeKey(id)) || savedAnswers[id] || failedAnswers[id] || localStorage.getItem("return0-code-" + id);
}

function saveCode(id, code) {
  localStorage.setItem(codeKey(id), code);
}
