// This file controls the page. The heavy work happens in two workers
// (background scripts), so the page never freezes:
//   compiler-worker.js  turns C code into a program
//   runner-worker.js    runs that program

const TIME_LIMIT = 2000; // milliseconds a program may run

const codeBox = document.getElementById("code");
const inputBox = document.getElementById("input");
const runButton = document.getElementById("run");
const statusText = document.getElementById("status");
const messagesBox = document.getElementById("messages");
const outputBox = document.getElementById("output");

// ---------- Compiling ----------

// We keep one compiler for as long as the page is open, because it is slow to load.
const compiler = new Worker("compiler-worker.js", { type: "module" });

compiler.onmessage = function (event) {
  const message = event.data;

  if (message.type === "progress") {
    statusText.textContent = "Loading compiler: " + message.percent + "%";
  } else if (message.type === "ready") {
    finish("Ready. Press Run.");
  } else if (message.type === "failed") {
    statusText.textContent = "The compiler did not load. Check your internet and refresh the page.";
    messagesBox.textContent = message.error;
  } else if (message.type === "compiled") {
    messagesBox.textContent = message.messages;
    if (message.program) {
      runProgram(message.program, inputBox.value);
    } else {
      finish("Your code has an error. See the compiler messages.");
    }
  }
};

compiler.onerror = function () {
  statusText.textContent = "The compiler did not load. Check your internet and refresh the page.";
};

runButton.onclick = function () {
  runButton.disabled = true;
  messagesBox.textContent = "";
  outputBox.textContent = "";
  statusText.textContent = "Compiling...";
  compiler.postMessage(codeBox.value);
};

// ---------- Running ----------

// Every run gets a new worker. If the program never ends, we can throw the worker away.
function runProgram(program, input) {
  const runner = new Worker("runner-worker.js", { type: "module" });
  let timer;

  function stop(text) {
    clearTimeout(timer);
    runner.terminate();
    finish(text);
  }

  runner.onmessage = function (event) {
    const message = event.data;

    if (message.type === "started") {
      // The clock starts here, so slow loading is not counted against the student.
      timer = setTimeout(function () {
        stop("Stopped: the program ran for more than 2 seconds. Is there an infinite loop?");
      }, TIME_LIMIT);
    } else if (message.type === "output") {
      outputBox.textContent += message.text;
    } else if (message.type === "finished") {
      stop(message.text);
    }
  };

  runner.onerror = function () {
    stop("The program could not be started. Check your internet and try again.");
  };

  statusText.textContent = "Running...";
  runner.postMessage({ program: program, input: input });
}

function finish(text) {
  statusText.textContent = text;
  runButton.disabled = false;
}
