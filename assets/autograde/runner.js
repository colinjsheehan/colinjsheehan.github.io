// Paper 4 autograder: the page side. Starts worker.js, grades one test at a
// time, runs the whole program for the Run button, and stops the Worker if
// either goes past the task's time limit.
//
//   const grader = new Autograder({ onStatus: text => ... });
//   const result = await grader.grade(taskSource, studentSource, {
//     onTest: ({n, total, test, limitMs}) => ...,   // a test is starting
//     onRow:  (row, n) => ... });                   // a test has finished
//   // result: {task, harness, score, max, error, tests: [{id, label, marks, hidden, ok, why}]}
//
//   const run = await grader.run(taskSource, studentSource, ["first input", ...]);
//   // run: {output, error, need_input, files, stopped}
//
// Why one test at a time: Pyodide cannot be interrupted from inside without
// SharedArrayBuffer, which GitHub Pages cannot switch on. Stopping the Worker
// is the only sure stop, and it loses everything the Worker was doing. Grading
// test by test means a stuck test costs only that test.
//
// worker.js and bundle.json are looked for next to this file.

(function () {
  const SPARE_MS = 1000;          // on top of the task's time limit, for messaging
  const HERE = document.currentScript ? new URL(".", document.currentScript.src).href
                                      : "/assets/autograde/";

  class Autograder {
    constructor({ workerURL = HERE + "worker.js", onStatus = () => {} } = {}) {
      this.workerURL = workerURL;
      this.onStatus = onStatus;
      this.nextId = 1;
      this.waiting = new Map();
      this.start();
    }

    start() {
      this.worker = new Worker(this.workerURL);
      this.ready = new Promise((resolve, reject) => {
        this.worker.onmessage = (event) => {
          const m = event.data;
          if (m.type === "ready") { this.info = m; resolve(m); return; }
          if (m.type === "failed") { reject(new Error(m.error)); return; }
          const w = this.waiting.get(m.id);
          if (!w) return;
          this.waiting.delete(m.id);
          clearTimeout(w.timer);
          m.ok ? w.resolve(m.value) : w.reject(new Error(m.error));
        };
        this.worker.onerror = (e) => reject(new Error(e.message || "worker failed to start"));
      });
      this.onStatus("Loading Python…");
      this.ready.then(m => this.onStatus(`Python ${m.python} ready`), () => {});
    }

    restart() {
      this.worker.terminate();
      for (const w of this.waiting.values()) { clearTimeout(w.timer); w.reject(new Error("restarted")); }
      this.waiting.clear();
      this.start();
    }

    // Send one request; reject with "timeout" if no answer within ms.
    call(message, ms) {
      const id = this.nextId++;
      return new Promise((resolve, reject) => {
        const timer = ms ? setTimeout(() => {
          this.waiting.delete(id);
          reject(new Error("timeout"));
        }, ms) : null;
        this.waiting.set(id, { resolve, reject, timer });
        this.worker.postMessage({ id, ...message });
      });
    }

    // Stop a stuck Worker and wait for a fresh one.
    async recover() {
      this.onStatus("Restarting Python…");
      this.restart();
      await this.ready;
    }

    async grade(task, student, { onTest = () => {}, onRow = () => {} } = {}) {
      await this.ready;
      const plan = await this.call({ type: "describe", task });
      const limitMs = plan.time_limit_s * 1000;
      const result = { task: plan.task, harness: plan.harness, score: 0, error: null, tests: [],
                       max: plan.tests.reduce((sum, t) => sum + t.marks, 0) };

      for (const [n, test] of plan.tests.entries()) {
        this.onStatus(`Test ${n + 1} of ${plan.tests.length}`);
        onTest({ n, total: plan.tests.length, test, limitMs: limitMs + SPARE_MS });
        let row;
        try {
          const r = await this.call({ type: "grade", task, student, only: [test.id] }, limitMs + SPARE_MS);
          row = r.tests[0];
          result.error = result.error || r.error;
        } catch (e) {
          if (e.message !== "timeout") throw e;
          row = { ...test, ok: false,
                  why: `stopped after ${plan.time_limit_s} s (is there a loop that never ends?)` };
          await this.recover();
        }
        if (row.ok) result.score += row.marks;
        result.tests.push(row);
        onRow(row, n);
      }
      this.onStatus(`Done: ${result.score} / ${result.max}`);
      return result;
    }

    // Run the whole program once (the Run button). limitS is the task's time limit;
    // a run gets twice that, as harness.run_program does on a computer.
    async run(task, student, inputs = [], limitS = 5) {
      await this.ready;
      try {
        const r = await this.call({ type: "run", task, student, inputs }, limitS * 2000 + SPARE_MS);
        return { ...r, stopped: false };
      } catch (e) {
        if (e.message !== "timeout") throw e;
        await this.recover();
        return { output: "", files: {}, need_input: null, stopped: true,
                 error: `stopped after ${limitS * 2} s (is there a loop that never ends?)` };
      }
    }
  }

  Autograder.SPARE_MS = SPARE_MS;
  window.Autograder = Autograder;
})();
