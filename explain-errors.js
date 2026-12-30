// Explains common compiler messages in simple words.
// To add one, write a new row in EXPLANATIONS: what the compiler says, and what to tell the student.

// How to print or read each type
const PERCENT_CODES = { int: "%d", float: "%f", char: "%c", long: "%ld", "long long": "%lld" };

// A row's second part is a text, or a function that makes one. A function gets:
//   found  the message. found[1] is the first part in ( ), found[2] the second
//   line   the student's line of code
//   notes  the extra notes the compiler wrote under the message
const EXPLANATIONS = [
  // ---------- Missing or extra symbols ----------
  [/expected ';' in 'for'/, "A for loop needs two semicolons inside its brackets, like for (i = 0; i < 5; i++)."],
  [/expected ';'/, (found, line) => /\belse\s*\(/.test(line)
    ? "else can't have a condition. Write else if (...) if you want to check something."
    : "A semicolon ; is missing at the end of this line."],
  [/missing terminating '"'/, 'A text starts with " here but never ends. Add the closing ".'],
  [/missing terminating ' character/, "A ' starts here but never ends. Add the closing '."],
  [/multi-character character constant/, "Single quotes are for one letter, like 'A'. For a longer text, use double quotes, like \"hello\"."],
  [/expected '\)'/, "Something is missing here. It is usually a closing ) or a comma between two values."],
  [/expected '\(' after '(\w+)'/, (found) => "The condition after " + found[1] + " must be inside ( )."],
  [/expected '}'/, "A { was opened but never closed. Count your { and }: there must be the same number of each."],
  [/extraneous closing brace/, "There is one } too many. Count your { and }."],
  [/expected identifier or '\('/, "This line is outside main. There is probably an extra } somewhere above it."],
  [/unterminated \/\* comment/, "A comment starts with /* here but never ends. Add */ where it should stop."],
  [/character <U\+20(1[89]|1C|1D)>/, "These are curly quotes, which often come from copied text. Delete them and type the quotes again on your keyboard."],
  [/character <U\+/, "C can't read one character here. It often comes from copied text. Delete it and type it again."],
  [/expected expression/, function (found, line) {
    if (/=>|=</.test(line)) return "Write >= or <=, with the = sign last.";
    if (/^\s*}?\s*else\b/.test(line)) return "This else has no if right before it. If more than one line belongs to the if, put them inside { }.";
    return "C expected a value here. Look for something missing or extra, like two signs in a row.";
  }],

  // ---------- Names ----------
  [/undeclared identifier '([sS]tring)'/, 'C has no type called string. Use an array of letters, like char name[50];'],
  [/undeclared identifier '(bool|true|false)'/, (found) => "To use " + found[1] + ", add #include <stdbool.h> at the top."],
  [/undeclared identifier '(.+?)'; did you mean '(.+?)'/, (found) =>
    "C doesn't know " + found[1] + ". Did you mean " + found[2] + "? Capital and small letters are different in C."],
  [/undeclared identifier '(.+?)'/, (found) =>
    "C doesn't know " + found[1] + ". Make the variable before you use it, like int " + found[1] + "; or check the spelling."],
  [/undeclared library function '(.+?)'/, function (found, line, notes) {
    const header = notes.match(/include the header (<.+?>)/);
    return "To use " + found[1] + ", add #include " + (header ? header[1] : "and its header file") + " at the top.";
  }],
  [/undeclared function '(.+?)'/, function (found, line, notes) {
    const name = notes.match(/did you mean '(.+?)'/);
    return "C doesn't know " + found[1] + "." + (name ? " Did you mean " + name[1] + "?" : " Check the spelling.") +
      " Capital and small letters are different in C.";
  }],
  [/unknown type name 'include'/, "Put a # before include, like #include <stdio.h>."],
  [/unknown type name '(.+?)'/, (found) => "C doesn't know the type " + found[1] + ". Check the spelling. Types are written in small letters, like int."],
  [/redefinition of '(.+?)'/, (found) =>
    "You already made " + found[1] + ". To change its value, leave out the type, like " + found[1] + " = 5;"],
  [/'(.+?)' file not found/, (found) => "There is no file called " + found[1] + ". Check the spelling, like stdio.h."],

  // ---------- printf and scanf ----------
  [/format specifies type '(.+?)' but the argument has type '(.+?)'/, function (found, line) {
    const [, wanted, type] = found;
    const isPointer = type.includes("*");
    const isScanf = /scanf/.test(line) || (wanted.includes("*") && !wanted.includes("char"));

    if (type.includes("char (*)")) return "Don't put & before a text in scanf. Write it like scanf(\"%s\", name);";
    if (isScanf && type === "char *") return "The % code doesn't match the variable. Use %c for one letter, or %s for a text.";
    if (/^char ?[[*]/.test(type)) return "The % code doesn't match the variable. For a text, use %s.";
    if (isScanf && !isPointer) return "scanf needs an & before the variable, like scanf(\"%d\", &a);";
    if (!isScanf && isPointer) return "printf needs the value itself, so don't put & before the variable.";

    const name = type.replace(" *", "");
    const code = name === "double" ? (isScanf ? "%lf" : "%f") : PERCENT_CODES[name];
    return "The % code doesn't match the variable." + (code ? " For " + name + ", use " + code + "." : " Check which code this type needs.");
  }],
  [/more '%' conversions than data arguments/, "There are more % codes in the text than variables after it. Each % code needs its own variable."],
  [/data argument not used by format string/, "There are more variables than % codes in the text. Each variable needs its own % code."],

  // ---------- Values and types ----------
  [/invalid operands to binary expression/, function (found, line) {
    if (/scanf/.test(line)) return "A comma is missing between two variables, like &a, &b.";
    if (/%/.test(line)) return "% (the remainder) only works with whole numbers, not with float or double.";
    return "These two values can't be used together with this sign.";
  }],
  [/pointer to integer conversion.*'char' with/, "Use single quotes for one letter, like 'A'."],
  [/pointer to integer conversion.*type 'char\[/, "You are giving a text to a number variable. Write the number without quotes."],
  [/expression is not assignable/, "The left side of = must be one variable, like total = a + b;"],
  [/is not a function or function pointer/, "This looks like you are using a number as a function. To multiply, write * between the values."],
  [/chained comparison/, "Check one thing at a time and join them with &&, like a > 1 && a < 3."],
  [/return type of 'main' is not 'int'/, "Use int main() instead of void main(), and write return 0; at the end."],

  // ---------- The program runs, but it may do something strange ----------
  [/using the result of an assignment as a condition/, "One = changes the variable. To compare, use two: =="],
  [/equality comparison result unused/, "Two == only compare. To give the variable a value, use one ="],
  [/(\w+) (?:statement|loop) has empty body/, (found) =>
    "There is a ; right after " + found[1] + " (...), so the " + found[1] + " does nothing. Remove that semicolon."],
  [/variable '(.+?)' is (?:used )?uninitialized/, (found) => found[1] + " is used before it gets a value. Give it one first, like " + found[1] + " = 0;"],
  [/non-void function does not return a value/, "This function promises to give back a value, but it can end without a return."],
  [/division by zero|remainder by zero/, "You can't divide by zero."],
  [/array index .+ is past the end/, "This place is outside the array. For example, an array of size 3 has only the places 0, 1 and 2."],
  [/unused variable '(.+?)'|variable '(.+?)' set but not used/, (found) => "You made " + (found[1] || found[2]) + " but never used it. That is allowed, but did you forget something?"],
];

// Splits the compiler's text into { line, isError, text, notes }, one for each message.
function splitMessages(messages) {
  const list = [];
  for (const row of messages.split("\n")) {
    const start = row.match(/^main\.c:(\d+):\d+: (?:fatal )?(error|warning): (.*)/);
    if (start) list.push({ line: Number(start[1]), isError: start[2] === "error", text: start[3], notes: "" });
    else if (list.length > 0) list[list.length - 1].notes += row + "\n";
  }
  return list;
}

// Gives back the text for one message, or "" if we have no explanation for it.
function explainOne(message, codeLines) {
  for (const [pattern, answer] of EXPLANATIONS) {
    const found = message.text.match(pattern);
    if (!found) continue;
    return typeof answer === "string" ? answer : answer(found, codeLines[message.line - 1] || "", message.notes);
  }
  return "";
}

// Gives back a list like [{ line: 3, text: "A semicolon..." }].
function explainMessages(messages, code) {
  const codeLines = code.split("\n");
  const list = splitMessages(messages);
  const firstError = list.find((message) => message.isError);

  if (firstError) {
    // One mistake often causes many errors, so explain only the first line that has one.
    for (const message of list) {
      const text = message.line === firstError.line && explainOne(message, codeLines);
      if (text) return [{ line: message.line, text: text }];
    }
    return [{ line: firstError.line, text: "Start here. Other errors often go away when you fix the first one." }];
  }

  if (messages === "" && !/\bmain\s*\(/.test(code)) {
    return [{ line: 0, text: "Your program has no main. Every C program starts at int main(), spelled exactly like that." }];
  }

  // Only warnings: show up to three, and only the first one for each line.
  const warnings = [];
  for (const message of list) {
    const text = explainOne(message, codeLines);
    const known = warnings.some((other) => other.text === text || other.line === message.line);
    if (text && !known) warnings.push({ line: message.line, text: text });
  }
  return warnings.slice(0, 3);
}
