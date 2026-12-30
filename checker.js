// Decides whether a program's output is correct.

// Removes extra spaces at the end of each line, and extra empty lines at the end.
function cleanOutput(text) {
  const lines = text.split("\n").map((line) => line.trimEnd());
  return lines.join("\n").trimEnd();
}

// Runs one test and gives back { passed, output, problem, broken }.
async function runTest(program, test) {
  const result = await runC(program, test.input);
  const sameOutput = cleanOutput(result.output) === cleanOutput(test.output);
  return {
    passed: result.problem === "" && sameOutput,
    output: result.output,
    problem: result.problem,
    broken: result.broken,
  };
}
