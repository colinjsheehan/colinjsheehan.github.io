// Web Worker for the Paper 4 autograder. It loads Pyodide (CPython compiled to
// WebAssembly) and harness.py once, then runs and grades on request. It runs off
// the page's main thread, so a student's endless loop cannot freeze the page: the
// page stops this whole Worker after the time limit (see runner.js).
//
// harness.py comes inside bundle.json, next to this file (the site will not
// publish .py files; bundle.py writes it).
//
// Messages in:  {id, type: "describe", task}
//               {id, type: "grade", task, student, only: [testId]}
//               {id, type: "run", task, student, inputs: [line, ...]}
//               (task is the task file's source text)
// Messages out: {type: "ready", python, pyodide, harness} once loaded
//               {type: "failed", error} if it could not load
//               {id, ok: true, value} or {id, ok: false, error}

const PYODIDE = "/vendor/pyodide/0.28.3/";
const BUNDLE = new URL("bundle.json", self.location).href;
importScripts(PYODIDE + "pyodide.js");

const loading = (async () => {
  const [py, bundle] = await Promise.all([
    loadPyodide({ indexURL: PYODIDE }),
    fetch(BUNDLE, { cache: "no-cache" }).then(r => {
      if (!r.ok) throw new Error("bundle.json not found (" + r.status + ")");
      return r.json();
    }),
  ]);
  py.FS.mkdirTree("/autograde");
  py.FS.writeFile("/autograde/harness.py", bundle.harness);
  py.runPython("import sys, json; sys.path.insert(0, '/autograde'); import harness");
  postMessage({ type: "ready", python: py.runPython("sys.version.split()[0]"),
                pyodide: py.version, harness: py.runPython("harness.VERSION") });
  return py;
})();
loading.catch(e => postMessage({ type: "failed", error: String(e) }));

const CALLS = {
  describe: "json.dumps(harness.describe(TASK_SRC))",
  grade: "json.dumps(harness.grade(TASK_SRC, STUDENT_SRC, ONLY))",
  run: "json.dumps(harness.run_program(TASK_SRC, STUDENT_SRC, INPUTS))",
};

onmessage = async (event) => {
  const { id, type, task, student, only, inputs } = event.data;
  try {
    if (!CALLS[type]) throw new Error("unknown request: " + type);
    const py = await loading;
    py.globals.set("TASK_SRC", task);
    py.globals.set("STUDENT_SRC", student || "");
    py.globals.set("ONLY", only ? py.toPy(only) : null);
    py.globals.set("INPUTS", py.toPy(inputs || []));
    postMessage({ id, ok: true, value: JSON.parse(py.runPython(CALLS[type])) });
  } catch (e) {
    postMessage({ id, ok: false, error: String(e) });
  }
};
