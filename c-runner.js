// Shared code for compiling and running C. The page uses three functions:
//   loadCompiler(showPercent)  downloads the compiler
//   compileC(code)             gives back { program, messages, broken }
//   runC(program, input)       gives back { output, problem, broken }
// "broken" is true if something of ours went wrong, not the student's code.
// Each one returns a Promise, so the page can write: await compileC(code)

const TIME_LIMIT = 2000; // milliseconds a program may run
const COMPILE_LIMIT = 20000; // milliseconds compiling may take. It normally takes less than 1000.

let compiler; // one compiler is kept while the page is open, because it is slow to load

function loadCompiler(showPercent) {
  compiler = new Worker("compiler-worker.js?v=11", { type: "module" });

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
    // Some strange code can keep the compiler busy forever, so we stop waiting at some point.
    const timer = setTimeout(function () {
      finish({ program: null, messages: "Stopped: compiling took too long.", broken: false }, true);
    }, COMPILE_LIMIT);

    async function finish(result, needsNewCompiler) {
      clearTimeout(timer);
      if (needsNewCompiler) {
        compiler.terminate();
        await loadCompiler(function () {}).catch(function () {});
      }
      resolve(result);
    }

    compiler.onmessage = function (event) {
      finish(event.data, event.data.broken);
    };
    compiler.postMessage(code);
  });
}

// "problem" is empty when the program ran normally.
function runC(program, input) {
  return new Promise(function (resolve) {
    // Every run gets a new worker. If the program never ends, we throw the worker away.
    const runner = new Worker("runner-worker.js?v=11", { type: "module" });
    let output = "";
    let timer;

    function stop(problem, broken = false) {
      clearTimeout(timer);
      runner.terminate();
      resolve({ output: output, problem: problem, broken: broken });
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
      stop("The program could not be started. Check your internet and try again.", true);
    };

    runner.postMessage({ program: program, input: input });
  });
}
