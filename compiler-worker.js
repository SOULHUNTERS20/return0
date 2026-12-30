// This worker loads the C compiler (Clang) and turns C code into a WebAssembly program.
// WebAssembly is a kind of machine code that browsers can run.

import { runClang, Exit } from "https://cdn.jsdelivr.net/npm/@yowasp/clang@22.0.0-git20695-13/gen/bundle.js";

function showProgress(event) {
  const percent = Math.floor((event.doneLength / event.totalLength) * 100);
  postMessage({ type: "progress", percent: percent });
}

async function compile(code) {
  // The compiler sends its errors and warnings in small pieces. We join them here.
  let messages = "";
  const decoder = new TextDecoder();
  function saveMessages(bytes) {
    if (bytes) messages += decoder.decode(bytes, { stream: true });
  }

  let program = null;
  let broken = false; // true if the compiler itself had a problem
  try {
    const files = await runClang(
      // The last option turns the "void main" warning into an error,
      // because a program with void main() crashes in the browser.
      ["clang", "main.c", "-o", "a.wasm", "-lm", "-Wall", "-Werror=main-return-type"],
      { "main.c": code },
      { stdout: saveMessages, stderr: saveMessages }
    );
    program = files["a.wasm"];
  } catch (error) {
    // Exit means the student's code has a mistake. Anything else is our problem.
    if (!(error instanceof Exit)) {
      broken = true;
      messages += "Compiler problem: " + error.message;
    }
  }

  if (messages.includes("main-return-type")) {
    messages = "Use int main() instead of void main(), and write return 0; at the end.\n\n" + messages;
  }

  postMessage({ type: "compiled", program: program, messages: messages, broken: broken });
}

onmessage = function (event) {
  compile(event.data);
};

// Passing null means "only download the compiler, don't compile anything yet".
try {
  await runClang(null, {}, { fetchProgress: showProgress });
  postMessage({ type: "ready" });
} catch (error) {
  postMessage({ type: "failed", error: error.message });
}
