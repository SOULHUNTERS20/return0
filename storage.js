// Saves the student's work in this browser, using localStorage.
// It stays after the page is closed, but it is not shared with other computers.

const SOLVED_KEY = "return0-solved";

function getSolved() {
  return JSON.parse(localStorage.getItem(SOLVED_KEY) || "[]");
}

function markSolved(id) {
  const solved = getSolved();
  if (!solved.includes(id)) {
    solved.push(id);
    localStorage.setItem(SOLVED_KEY, JSON.stringify(solved));
  }
}

function getSavedCode(id) {
  return localStorage.getItem("return0-code-" + id);
}

function saveCode(id, code) {
  localStorage.setItem("return0-code-" + id, code);
}
