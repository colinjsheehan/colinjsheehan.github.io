/* LIVE-LANG: Python or 0478 pseudocode for a live task (/live/ and /live/grid/), 15 Dec 2026.
   Colin: "Can we run the pseudocode like on [the kata] as this is what they are tested."

   A pseudocode task is marked by its id: "ps-..." (as Paper 4 tasks are "p4-..."), so the hand-in
   receiver needs no change. The student page runs it with Pseudo0478 (gcse-kata/pseudo0478.js,
   the GCSE kata's runner, copied to /assets/ by build_site.py).

   Test inputs. Set 1 pseudocode has no arrays, so a task's data comes in through INPUT, as in
   the exam. The starter carries one line
       // INPUTS: 12, 45, 7, 30, 18
   and each INPUT takes the next value from it, so a Run needs no typing. Without the line,
   INPUT asks in a box. The hidden check swaps this line, so the teacher's hidden line is
       // INPUTS: 20, 3, 15, 9
   (or any NAME <- value line, as Python's NAME = value). If a student deletes their INPUTS
   line, the hidden check puts the teacher's line back in at the top, so deleting it is no
   way round the check.

   LiveLang.isPc(task)               true for a pseudocode task
   LiveLang.taskId(pc)               a fresh task id, with "ps-" for pseudocode
   LiveLang.hiddenName(line)         the name a hidden line swaps (INPUTS for an inputs line)
   LiveLang.swapLine(code, line, pc) the code with that line swapped, or null
   LiveLang.inputsOf(code)           the values on the INPUTS line, or null
   LiveLang.guess(code)              "pc", "py" or null: what the code looks like
   LiveLang.runPc(code, opts)        {out, error: null | {message, line}}; opts.ask for INPUT
                                     when there is no INPUTS line; opts.maxSteps
   LiveLang.hiddenHash(text)         Promise of the SHA-256 (hex) of an output, normalised
   LiveLang.hiddenMatch(out, hid)    Promise of true/false: does out match the hidden check?

   HIDDEN CHECK AS A HASH (v8, 15 Dec 2026). A student device is sent the hidden line and a
   SHA-256 of the output it should give, never the output itself, so dev tools show nothing to
   copy. Normalised as the visible check is: \r removed, trailing spaces cut, blank lines at the
   end dropped, lines joined with \n, UTF-8. The receiver (hiddenHash_), the task bank and
   lesson plans (tooling/live/hidden_hash.py) and the Thonny plug-in hash the same way.
   A hidden check that still carries "expected" (an older receiver) is compared as text. */
(function (root) {
  "use strict";
  const INPUTS = /^\s*\/\/\s*INPUTS\s*:(.*)$/i;
  function isPc(t) { return !!t && (t.lang === "pc" || /^ps-/.test(String(t.id || ""))); }
  function taskId(pc) { return (pc ? "ps-" : "") + Date.now().toString(36); }
  function hiddenName(line) {
    const s = String(line || "");
    if (INPUTS.test(s)) return "INPUTS";
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*(=(?!=)|←|<-)/.exec(s);
    return m ? m[1] : null;
  }
  function swapLine(code, line, pc) {
    const name = hiddenName(line); if (!name) return null;
    const lines = String(code || "").split("\n");
    const re = name === "INPUTS" ? /^(\s*)\/\/\s*INPUTS\s*:/i
      : new RegExp("^(\\s*)" + name + (pc ? "\\s*(←|<-)" : "\\s*=(?!=)"));
    for (let i = 0; i < lines.length; i++) {
      const m = re.exec(lines[i]);
      if (m) { lines[i] = m[1] + String(line).trim(); return lines.join("\n"); }
    }
    if (pc && name === "INPUTS") return String(line).trim() + "\n" + String(code || "");
    return null;
  }
  function inputsOf(code) {
    const lines = String(code || "").split("\n");
    for (let i = 0; i < lines.length; i++) {
      const m = INPUTS.exec(lines[i]);
      if (m) return m[1].trim() === "" ? [] : m[1].split(",").map(v => v.trim().replace(/^"(.*)"$/, "$1"));
    }
    return null;
  }
  function runPc(code, opts) {
    opts = opts || {};
    const P = root.Pseudo0478;
    if (!P) return {out: "", error: {message: "The pseudocode runner did not load. Reload the page.", line: null}};
    const inputs = inputsOf(code), o = {maxSteps: opts.maxSteps || 1000000};
    if (inputs) o.inputs = inputs; else if (opts.ask) o.ask = opts.ask;
    const res = P.run(code, o);
    if (res.error && inputs && /more inputs than this test types/.test(res.error.message))
      res.error.message = "The program asked for more inputs than the // INPUTS: line gives.";
    return res;
  }
  /* Which language a piece of code looks like: "pc", "py", or null when it is unclear (both or
     neither). The grid warns at Set task when this disagrees with the language picked. */
  const PC_SIGNS = [/←|<-/, /^\s*\/\/\s*INPUTS\s*:/m,
    /^\s*(OUTPUT|INPUT|DECLARE|CONSTANT|ENDIF|ENDWHILE|NEXT|REPEAT|UNTIL|PROCEDURE|ENDPROCEDURE|FUNCTION|ENDFUNCTION|ENDCASE)\b/m];
  const PY_SIGNS = [/\bprint\s*\(/, /^\s*#/m, /^\s*(def|for|if|elif|else|while)\b[^\n]*:\s*(#.*)?$/m, /^\s*[A-Za-z_]\w*\s*=(?!=)/m];
  function guess(code) {
    const s = String(code || ""), pc = PC_SIGNS.some(r => r.test(s)), py = PY_SIGNS.some(r => r.test(s));
    return pc === py ? null : pc ? "pc" : "py";
  }
  function hiddenNorm(t) {
    const a = String(t == null ? "" : t).replace(/\r/g, "").split("\n").map(l => l.replace(/\s+$/, ""));
    while (a.length && a[a.length - 1] === "") a.pop();
    return a.join("\n");
  }
  async function hiddenHash(text) {
    const c = (typeof crypto !== "undefined" && crypto.subtle) ? crypto : require("crypto").webcrypto;
    const d = await c.subtle.digest("SHA-256", new TextEncoder().encode(hiddenNorm(text)));
    return Array.from(new Uint8Array(d)).map(b => b.toString(16).padStart(2, "0")).join("");
  }
  async function hiddenMatch(out, hid) {
    if (!hid) return false;
    if (typeof hid.hash === "string" && /^[0-9a-f]{64}$/.test(hid.hash)) return (await hiddenHash(out)) === hid.hash;
    if (hid.expected != null) return hiddenNorm(out) === hiddenNorm(hid.expected);
    return false;
  }
  const api = {isPc, taskId, hiddenName, swapLine, inputsOf, runPc, guess, hiddenHash, hiddenMatch, hiddenNorm};
  if (typeof module === "object" && module.exports) module.exports = api;
  root.LiveLang = api;
})(typeof window !== "undefined" ? window : globalThis);
