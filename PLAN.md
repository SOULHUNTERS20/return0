# return0

A free C practice site for first-year college students. They solve our own questions in the browser, and a leaderboard shows how many each person has solved.

## Rules for this project

- Budget is ₹0. Use only free plans. No paid code runner.
- The owner is a beginner. Keep the code simple: plain HTML, CSS and JavaScript, no framework, no build step.
- Explain each file in simple words after writing it. He must be able to explain it himself.
- Work one phase at a time. Stop and let him test before starting the next phase.
- Make small git commits with clear messages, and push each one to GitHub.
- Correct answers for checking questions stay in `private/`, which is not uploaded to GitHub.
- Write our own questions. Do not copy from textbooks or from other sites.
- Never put secret keys in the code or on GitHub.

## Parts

| Part | Tool |
|---|---|
| Website | HTML, CSS, JavaScript |
| Code editor | CodeMirror |
| C compiler | YoWASP Clang (`@yowasp/clang` on npm), runs in the browser |
| Running the program | `@bjorn3/browser_wasi_shim`, a browser WASI library |
| Login and database | Supabase free plan |
| Hosting | GitHub Pages |

## Compiler test results (30 Dec 2026)

Version tested: `@yowasp/clang` 22.0.0-git20695-13. 22 small C programs were compiled, and the results were run in Node.js 22.

- 17 of 18 valid programs gave the right output: printf, scanf with %d %f %lf %c %s %lld, #define, math.h, string.h, fgets, getchar, structs, pointers, arrays, recursion, malloc, switch.
- A missing semicolon and an undeclared variable gave clear errors with line numbers.
- A missing `&` in scanf gave a warning (with `-Wall`). Divide by zero stopped with "divide by zero".
- `void main()` compiled but crashed when run. Needs a fix or a clear message.
- Compiling also worked inside a Web Worker in desktop Chrome: about 0.7 s the first time, under 0.1 s after that.
- Compiler files are about 104 MB, or about 27 MB gzipped. The biggest file is about 74 MB.

Compile command used: `clang main.c -o a.wasm -lm -Wall`

Not tested yet:

- Phones (paused for now, computers only)

Tested with a small test page (now replaced by `question.html`) in the Claude desktop app's browser:

- Compiling and running both work in the browser, with input.
- The compiler loads from the jsDelivr CDN, about 23 MB compressed. After a reload it came from the browser's cache.
- The live site, https://soulhunters20.github.io/return0/, works the same as on the local computer.
- Infinite loops are stopped after 2 seconds. Output is stopped at 10,000 bytes.
- `main()` with no return type gives a compile error.
- `void main()` used to crash. It now gives a compile error that says to use `int main()`.
- `@runno/wasi` was not used, because its code hides crash reasons such as "divide by zero".

JSCPP was also tested and rejected. It failed on `int main(void)`, `%lf`, `scanf("%c")`, `#define PI 3.14159` and `long long`.

## Phases

### Phase 1: practice site, no login (built, waiting for the owner to test)

- List of 10 questions: input/output, arithmetic, if-else
- Question page with a code editor, a Run button and a Submit button
- Run uses the student's own input. Submit checks 4-5 tests and shows pass or fail for each.
- Compile and run in a Web Worker. Stop the worker if a program runs longer than 2 seconds, so an infinite loop can't freeze the page.
- Limit how much output is shown
- Ignore extra spaces and newlines at the end when comparing output
- Show progress while the compiler downloads the first time, and cache it
- Save code and solved questions in the browser
- Test every question with a correct solution and a wrong one
- README with a screenshot and how it works

### Phase 2: login and saved progress (built, real login tested by the owner on their computer)

- Supabase login with Google
- Tables: profiles, questions, submissions
- Turn on Row Level Security so students can only write their own rows
- A submission is one row per solved question. The first correct answer is kept, and the database fills in the person and the time.
- Unfinished code stays in the browser. Only solved code goes to the account.
- Work solved before logging in is not counted until the student presses Submit again.
- When adding a question, add it to `questions.js` and to the `questions` table.

### Phase 3: leaderboard (built, waiting for the owner to run the SQL and test)

- Rank by questions solved this week, and by total
- Streaks and a "most improved" list
- People choose a display name. Don't show their email.
- Only people who chose a name are listed, and only logged-in students can see the list.
- A streak counts weeks in a row, not days, because there are only about 5 new questions a week.
- A week starts on Monday, in Indian time.
- "Most improved" is this week compared with last week. Someone's first week doesn't count.

### Phase 4: catching fake scores

Checking happens in the student's browser, so a fake result can be sent. To catch this:

- Save the submitted code with every solved question
- Add an admin page that runs all saved code again with the same compiler and marks any that fail
- Remove points for failed ones
- Only the admin account can open this data. Check that in the database rules, not just on the page.

This catches fake scores. It does not catch copied answers or AI-written code, so no prizes or marks should depend on the leaderboard.

### Phase 5: adding questions

- Admin page to add and edit questions and tests
- Add about 5 questions a week, matching what is taught in class

## Known limits

- Supabase free projects pause after 1 week with no activity.
- The first visit is a big download, so it will be slow on weak mobile data.

## Start here

Build Phase 1 only. First make one small test page that compiles and runs a "sum of two numbers" program in the browser with input. Once that works, build the rest.
