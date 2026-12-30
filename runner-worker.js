// This worker runs one compiled program, then the page throws the worker away.
// A C program expects an operating system for things like scanf and printf.
// The browser has none, so the WASI library pretends to be one.

import { WASI, File, OpenFile, ConsoleStdout } from "https://cdn.jsdelivr.net/npm/@bjorn3/browser_wasi_shim@0.4.2/dist/index.js";

const OUTPUT_LIMIT = 10000; // bytes a program may print

class TooMuchOutput extends Error {}

// Messages can arrive while the library is still loading. The browser keeps
// them waiting until this file has finished loading.
onmessage = async function (event) {
  const { program, input } = event.data;
  const decoder = new TextDecoder();
  let printed = 0;

  function print(bytes) {
    const allowed = bytes.slice(0, OUTPUT_LIMIT - printed);
    printed += bytes.length;
    postMessage({ type: "output", text: decoder.decode(allowed, { stream: true }) });
    if (printed > OUTPUT_LIMIT) throw new TooMuchOutput();
  }

  // Every C program starts with three open files: input, output and errors.
  const stdin = new OpenFile(new File(new TextEncoder().encode(input)));
  const stdout = new ConsoleStdout(print);
  const stderr = new ConsoleStdout(print);
  const wasi = new WASI(["main"], [], [stdin, stdout, stderr]);

  let text;
  try {
    const { instance } = await WebAssembly.instantiate(program, {
      wasi_snapshot_preview1: wasi.wasiImport,
    });
    postMessage({ type: "started" });
    const exitCode = wasi.start(instance);
    text = "Finished. main returned " + exitCode + ".";
  } catch (error) {
    if (error instanceof TooMuchOutput) {
      text = "Stopped: the program printed too much. Is there an infinite loop?";
    } else {
      text = "The program crashed: " + error.message;
    }
  }
  postMessage({ type: "finished", text: text });
};
