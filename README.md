# return0

A free website for practising C. Pick a question, write code in the browser, and check it against tests. There is nothing to install.

**Try it: https://soulhunters20.github.io/return0/**

![A question page with a code editor and test results](screenshot.jpg)

## How it works

There is no server that runs code. Everything happens in the student's browser:

1. The page downloads Clang, a real C compiler that has been built to run in browsers. This is about 23 MB the first time. After that the browser normally uses its saved copy.
2. Clang turns the C code into WebAssembly, a kind of machine code that browsers can run.
3. The program runs in a Web Worker, which is a background script. If it runs for more than 2 seconds, the page stops it.
4. **Run** uses your own input. **Submit** runs every test and compares the output. Extra spaces at the end of a line and extra empty lines at the end are ignored.

Without login, code and solved questions are saved in the browser with `localStorage`. Students who log in with Google also get their solved questions, and the code that solved them, saved in a Supabase database. Row Level Security rules in the database let each student read and add only their own rows.

## Files

| File | What it does |
|---|---|
| `index.html`, `index.js` | Home page with the list of questions |
| `question.html`, `question.js` | Question page with the editor, Run and Submit |
| `load-questions.js` | Gets the questions from the database |
| `questions.js` | Backup copy of the first 15 questions, used if the database is down |
| `edit-questions.html`, `edit-questions.js` | Page where the admin adds and edits questions |
| `checker.js` | Decides whether the output is correct |
| `c-runner.js` | Starts the two workers and handles the time limit |
| `compiler-worker.js` | Compiles C code |
| `runner-worker.js` | Runs one compiled program |
| `privacy.html` | Tells students what is saved about them |
| `storage.js` | Remembers code and solved questions |
| `account.js` | Login, and saving solved questions to the account |
| `visits.js` | Counts visits with GoatCounter, without cookies |
| `config.js` | The address and public key of the Supabase project |
| `leaderboard.html`, `leaderboard.js` | The leaderboard |
| `profile.html`, `profile.js` | Username, display name and solved questions |
| `database.sql` | The database tables and security rules |
| `admin.html`, `admin.js` | Admin page that runs saved answers again to catch fake scores |
| `admin-names.js` | The part of the admin page that changes names |
| `admin-reports.js` | The part of the admin page that lists reported problems |
| `analytics.html`, `analytics.js` | Page where the admin sees visits, solved answers and questions |
| `explain-errors.js` | Explains common compiler errors in simple words |
| `report.js` | The "Report a problem" form on the question page |
| `goatcounter.js` | Reads the visit numbers from GoatCounter |
| `database-questions.sql` | Adds the loop questions to the database |
| `database-leaderboard.sql` | Rules for display names, and the function that counts scores |
| `database-admin.sql` | Rules for the admin and for failed answers |
| `database-editor.sql` | Moves the questions and tests into the database, with rules for editing them |
| `database-more-questions.sql` | Adds 90 more questions |
| `database-solutions.sql` | Model solutions, locked until a student solves the question |
| `database-usernames.sql` | Usernames that can be chosen only once |
| `database-name-changes.sql` | Display names can be changed only once a month |
| `database-admin-names.sql` | Lets the admin change names |
| `database-admin-stats.sql` | Counts people and answers for the admin |
| `database-analytics.sql` | Numbers for the analytics page, and a safe place for the GoatCounter key |
| `database-reports.sql` | Lets students report a problem, and the admin read it |
| `server.py` | Runs the site on your own computer |
| `favicon.svg` | The small icon in the browser tab |
| `style.css` | Colours and layout |

## Run it on your computer

You need Python. In this folder, run:

```
python server.py
```

Then open http://localhost:8000

## Made with

- [YoWASP Clang](https://github.com/YoWASP/clang)
- [browser_wasi_shim](https://github.com/bjorn3/browser_wasi_shim)
- [Supabase](https://supabase.com/)
- [CodeMirror 5](https://codemirror.net/5/)

## After changing a file

Browsers keep old copies of files for a while. The pages ask for files with a number, like `style.css?v=2`. After changing any `.js` or `.css` file, raise that number in every `.html` file and in `c-runner.js`, so nobody gets a mix of old and new files.
