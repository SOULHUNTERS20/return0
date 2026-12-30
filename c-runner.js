// Shared code for compiling and running C. The page uses three functions:
//   loadCompiler(showPercent)  downloads the compiler
//   compileC(code)             gives back { program, messages }
//   runC(program, input)       gives back { output, problem }
// Each one returns a Promise, so the page can write: await compileC(code)

const TIME_LIMIT = 2000; // milliseconds a program may run

let compiler; // one compiler is kept while the page is open, because it is slow to load

function loadCompiler(showPercent) {
  compiler = new Worker("compiler-worker.js", { type: "module" });

  return new Promise(function (resolve, reject) {
    compiler.onmessage = function (event) {
      if (event.data.type === "progress") showPercent(event.data.percent);
      if (event.data.type === "ready") resolve();
      if (event.data.type === "failed") reject(new Error(event.data.error));
    };
    compiler.onerror = function () {
      reject(new Error("The compiler file could not be loaded."));
    };
  });
}

function compileC(code) {
  return new Promise(function (resolve) {
    compiler.onmessage = function (event) {
      resolve(event.data);
    };
    compiler.postMessage(code);
  });
}

// "problem" is empty when the program ran normally.
function runC(program, input) {
  return new Promise(function (resolve) {
    // Every run gets a new worker. If the program never ends, we throw the worker away.
    const runner = new Worker("runner-worker.js", { type: "module" });
    let output = "";
    let timer;

    function stop(problem) {
      clearTimeout(timer);
      runner.terminate();
      resolve({ output: output, problem: problem });
    }

    runner.onmessage = function (event) {
      const message = event.data;
      if (message.type === "started") {
        // The clock starts here, so slow loading is not counted against the student.
        timer = setTimeout(function () {
          stop("Stopped after 2 seconds. Is there an infinite loop?");
        }, TIME_LIMIT);
      }
      if (message.type === "output") output += message.text;
      if (message.type === "finished") stop(message.problem);
    };

    runner.onerror = function () {
      stop("The program could not be started. Check your internet and try again.");
    };

    runner.postMessage({ program: program, input: input });
  });
}
