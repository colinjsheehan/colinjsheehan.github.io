/* Lesson plans for the live grid (/live/grid/), 15 Dec 2026.
   A plan is a lesson's live tasks in order: the Do Now, one hinge task mid-lesson and the
   plenary exit task. On the grid, "Lesson plan" fills the task form with one of them; the
   teacher still presses Set task. Task fields are the grid's own: title, text, starter,
   expected, hidden {line, hash} (v8: the hidden output is a SHA-256 only, made by
   tooling/live/hide_outputs.js). This file is published, so it holds NO model answers and no
   student names: the model answers are in tooling/live/plan_models.py (private), and
   tooling/live/t_lesson_plans.py runs each one, plain and with the hidden line swapped in,
   and checks both outputs against this file. */
(function(root){
  const PLANS = [
    {id: "y10-max-min-avg", title: "Y10: maximum, minimum and average", cls: "10CCOM",
     note: "First Y10 lesson after Christmas (Fri 8 Jan 2027, Week A P7-P8 double). Follows Totalling and counting (Y10-U3-L01).",
     tasks: [
      {role: "Do Now", title: "Do Now: total and count",
       text: "Retrieval from Totalling and counting.\n1. Add every score to total.\n2. Count the scores that are over 15.\nUse one loop. Your output must match exactly.",
       starter: "scores = [12, 45, 7, 30, 18]\ntotal = 0\ncount = 0\n# your loop here\n\nprint(\"Total:\", total)\nprint(\"Over 15:\", count)\n",
       expected: "Total: 112\nOver 15: 3",
       hidden: {line: "scores = [20, 3, 15, 9]", hash: "090d08f9af574a468ad3b43e0b3e19a26af219cd1f99ccd206159710b409e31c"}},
      {role: "Hinge", title: "Hinge: the coldest day",
       text: "This program should print the coldest temperature, but it prints 0.\nFix ONE line so it works for any list of temperatures.\nDo not type the answer in: it is checked with other temperatures too.",
       starter: "temps = [31, 28, 33, 27, 30]\nsmallest = 0\nfor t in temps:\n    if t < smallest:\n        smallest = t\nprint(\"Coldest:\", smallest)\n",
       expected: "Coldest: 27",
       hidden: {line: "temps = [40, 35, 38]", hash: "f087afcf076a381510cc10b57e4c0b3fffff5e7a3332065542cf2a64f19fbbef"}},
      {role: "Exit", title: "Exit: highest, lowest, average",
       text: "Print the highest mark, the lowest mark and the average mark.\nUse ONE loop. Do not use max(), min() or sum().\nThe average is total / count.\nPress Submit when your output matches.",
       starter: "marks = [56, 72, 41, 88, 63]\n# your code here\n\n",
       expected: "Highest: 88\nLowest: 41\nAverage: 64.0",
       hidden: {line: "marks = [10, 20, 60]", hash: "3349e109d7bf770ccb6a2fe1957f754c045308b5d8e1c3df177eab7dc6cbe268"}}
     ]},
    /* The same lesson in 0478 pseudocode (15 Dec 2026, Colin: "this is what they are tested"):
       lang "pc" makes it a pseudocode task (assets/live-lang.js). Set 1 has no arrays, so the
       data comes in through INPUT from the // INPUTS: line, as in the exam; the hidden check
       swaps that line. */
    {id: "y10-max-min-avg-pc", title: "Y10: maximum, minimum and average (pseudocode)", cls: "10CCOM",
     note: "The Fri 8 Jan 2027 lesson's tasks in 0478 pseudocode, run with the GCSE kata's runner.",
     tasks: [
      {role: "Do Now", lang: "pc", title: "Do Now: total and count (pseudocode)",
       text: "Retrieval from Totalling and counting, in 0478 pseudocode.\nINPUT 5 scores with one FOR loop.\n1. Add every score to Total.\n2. Count the scores that are over 15.\nINPUT takes the numbers on the // INPUTS: line. Your output must match exactly.",
       starter: "// INPUTS: 12, 45, 7, 30, 18\nDECLARE Score : INTEGER\nDECLARE Total : INTEGER\nDECLARE Count : INTEGER\nTotal ← 0\nCount ← 0\n// your loop here\n\nOUTPUT \"Total: \", Total\nOUTPUT \"Over 15: \", Count\n",
       expected: "Total: 112\nOver 15: 3",
       hidden: {line: "// INPUTS: 20, 3, 15, 9, 1", hash: "f5498eb1b17690ab833b7581829e87014af83371e5a5445d4b0ff8317def9995"}},
      {role: "Hinge", lang: "pc", title: "Hinge: the coldest day (pseudocode)",
       text: "This algorithm should output the coldest of 5 temperatures, but it outputs 0.\nFix ONE line so it works for any 5 temperatures.\nDo not type the answer in: it is checked with other temperatures too.",
       starter: "// INPUTS: 31, 28, 33, 27, 30\nDECLARE Temp : INTEGER\nDECLARE Smallest : INTEGER\nSmallest ← 0\nFOR Day ← 1 TO 5\n  INPUT Temp\n  IF Temp < Smallest\n    THEN\n      Smallest ← Temp\n  ENDIF\nNEXT Day\nOUTPUT \"Coldest: \", Smallest\n",
       expected: "Coldest: 27",
       hidden: {line: "// INPUTS: 40, 35, 38, 36, 39", hash: "f087afcf076a381510cc10b57e4c0b3fffff5e7a3332065542cf2a64f19fbbef"}},
      {role: "Exit", lang: "pc", title: "Exit: highest, lowest, average (pseudocode)",
       text: "INPUT 5 marks. Output the highest mark, the lowest mark and the average mark.\nUse ONE FOR loop and write it as in the exam.\nThe average is Total / 5 (/ always gives a REAL, so 64 shows as 64.0).\nPress Submit when your output matches.",
       starter: "// INPUTS: 56, 72, 41, 88, 63\n// your pseudocode here\n\n",
       expected: "Highest: 88\nLowest: 41\nAverage: 64.0",
       hidden: {line: "// INPUTS: 10, 20, 60, 30, 30", hash: "3349e109d7bf770ccb6a2fe1957f754c045308b5d8e1c3df177eab7dc6cbe268"}}
     ]}
  ];
  /* the task as the grid fills the form with it: the plan's role is not sent (lang picks the
     form's language; the id the grid makes then starts "ps-") */
  function forStudents(t){ const o = {}; ["lang", "title", "text", "starter", "expected", "hidden"].forEach(k => { if (t[k] != null) o[k] = t[k]; }); return o; }
  /* the same task in the other language (15 Dec 2026): the plan "X" pairs with "X-pc", task by
     role. The grid's Python / 0478 pseudocode buttons load it when the form holds a planned task. */
  function find(title){ for (const p of PLANS) for (const t of p.tasks) if (t.title === title) return {plan: p, task: t}; return null; }
  function twin(title, pc){
    const f = find(title); if (!f) return null;
    const id = pc ? f.plan.id.replace(/-pc$/, "") + "-pc" : f.plan.id.replace(/-pc$/, "");
    const p = PLANS.find(x => x.id === id), t = p && p.tasks.find(x => x.role === f.task.role);
    return t && t !== f.task ? forStudents(t) : null;
  }
  const api = {PLANS, forStudents, find, twin};
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.LessonPlans = api;
})(this);
