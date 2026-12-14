/* Lesson plans for the live grid (/live/grid/), 15 Dec 2026.
   A plan is a lesson's live tasks in order: the Do Now, one hinge task mid-lesson and the
   plenary exit task. On the grid, "Lesson plan" fills the task form with one of them; the
   teacher still presses Set task. Task fields are the grid's own: title, text, starter,
   expected, hidden {line, expected}. This file is published, so it holds NO model answers and no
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
       hidden: {line: "scores = [20, 3, 15, 9]", expected: "Total: 47\nOver 15: 1"}},
      {role: "Hinge", title: "Hinge: the coldest day",
       text: "This program should print the coldest temperature, but it prints 0.\nFix ONE line so it works for any list of temperatures.\nDo not type the answer in: it is checked with other temperatures too.",
       starter: "temps = [31, 28, 33, 27, 30]\nsmallest = 0\nfor t in temps:\n    if t < smallest:\n        smallest = t\nprint(\"Coldest:\", smallest)\n",
       expected: "Coldest: 27",
       hidden: {line: "temps = [40, 35, 38]", expected: "Coldest: 35"}},
      {role: "Exit", title: "Exit: highest, lowest, average",
       text: "Print the highest mark, the lowest mark and the average mark.\nUse ONE loop. Do not use max(), min() or sum().\nThe average is total / count.\nPress Submit when your output matches.",
       starter: "marks = [56, 72, 41, 88, 63]\n# your code here\n\n",
       expected: "Highest: 88\nLowest: 41\nAverage: 64.0",
       hidden: {line: "marks = [10, 20, 60]", expected: "Highest: 60\nLowest: 10\nAverage: 30.0"}}
     ]}
  ];
  /* the task as the grid sends it: the plan's role is not sent */
  function forStudents(t){ const o = {}; ["title", "text", "starter", "expected", "hidden"].forEach(k => { if (t[k] != null) o[k] = t[k]; }); return o; }
  const api = {PLANS, forStudents};
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.LessonPlans = api;
})(this);
