/* Task bank for the live grid (/live/grid/), 15 Dec 2026: short retrieval tasks by 0478
   programming topic, for a Do Now or a quick check at any point in the course. Every task comes
   twice, Python and 0478 pseudocode, with the same data and the same expected output; the grid
   fills the form with the version in the language that is picked. Task fields are the grid's
   own: title, text, starter, expected, hidden {line, hash}. The hidden output is a SHA-256 only
   (v8: tooling/live/hide_outputs.js), so dev tools show no answer. This file is published, so it
   holds NO model answers and no student names: the model answers are in
   tooling/live/bank_models.py (private), and tooling/live/t_task_bank.py runs each one, plain and
   with the hidden line swapped in, and checks both outputs against this file. Set 1 pseudocode
   has no arrays, so pseudocode data comes in through INPUT from the // INPUTS: line. */
(function(root){
  const NOCHEAT = "Do not type the answer in: it is checked with other values too.";
  const TOPICS = [
    {id: "io", title: "Input, output and arithmetic", tasks: [
      {id: "minutes",
       py: {title: "Minutes to hours",
        text: "Turn a number of minutes into hours and minutes.\nUse // (whole-number division) and % (remainder).\n" + NOCHEAT,
        starter: "minutes = 135\n# work out hours and mins here\n\nprint(hours, \"hours\", mins, \"minutes\")\n",
        expected: "2 hours 15 minutes",
        hidden: {line: "minutes = 200", hash: "ccfa1df0f04969827f181d3c08b35ecbd1309a52f0717d336fb831307c1ba319"}},
       pc: {title: "Minutes to hours (pseudocode)",
        text: "Turn a number of minutes into hours and minutes.\nUse DIV(Minutes, 60) and MOD(Minutes, 60).\n" + NOCHEAT,
        starter: "// INPUTS: 135\nDECLARE Minutes : INTEGER\nDECLARE Hours : INTEGER\nDECLARE Mins : INTEGER\nINPUT Minutes\n// work out Hours and Mins here\n\nOUTPUT Hours, \" hours \", Mins, \" minutes\"\n",
        expected: "2 hours 15 minutes",
        hidden: {line: "// INPUTS: 200", hash: "ccfa1df0f04969827f181d3c08b35ecbd1309a52f0717d336fb831307c1ba319"}}},
      {id: "rectangle",
       py: {title: "Area and perimeter",
        text: "Work out the area and the perimeter of a rectangle.\nThe perimeter is all four sides added up.\n" + NOCHEAT,
        starter: "width = 7\nheight = 4\n# your code here\n\nprint(\"Area:\", area)\nprint(\"Perimeter:\", perimeter)\n",
        expected: "Area: 28\nPerimeter: 22",
        hidden: {line: "width = 10", hash: "38e80636b6383cd2976284c636e2f7d84e130514bba9815cca2793e6e51904fe"}},
       pc: {title: "Area and perimeter (pseudocode)",
        text: "INPUT the width and the height of a rectangle.\nWork out its area and its perimeter (all four sides added up).\n" + NOCHEAT,
        starter: "// INPUTS: 7, 4\nDECLARE Width : INTEGER\nDECLARE Height : INTEGER\nDECLARE Area : INTEGER\nDECLARE Perimeter : INTEGER\nINPUT Width\nINPUT Height\n// your code here\n\nOUTPUT \"Area: \", Area\nOUTPUT \"Perimeter: \", Perimeter\n",
        expected: "Area: 28\nPerimeter: 22",
        hidden: {line: "// INPUTS: 10, 4", hash: "38e80636b6383cd2976284c636e2f7d84e130514bba9815cca2793e6e51904fe"}}}
    ]},
    {id: "selection", title: "Selection", tasks: [
      {id: "grade",
       py: {title: "Fix it: grade boundaries",
        text: "A mark of 80 or more is an A, 60 or more a B, 40 or more a C, anything lower a U.\nThis program gives a mark of 40 the wrong grade. Fix ONE line.\n" + NOCHEAT,
        starter: "mark = 40\nif mark >= 80:\n    grade = \"A\"\nelif mark >= 60:\n    grade = \"B\"\nelif mark > 40:\n    grade = \"C\"\nelse:\n    grade = \"U\"\nprint(\"Grade:\", grade)\n",
        expected: "Grade: C",
        hidden: {line: "mark = 80", hash: "182f6b001e5baa11c7c5222dd628d34d9230885b90443a74b89b3dd036af23c6"}},
       pc: {title: "Fix it: grade boundaries (pseudocode)",
        text: "A mark of 80 or more is an A, 60 or more a B, 40 or more a C, anything lower a U.\nThis algorithm gives a mark of 40 the wrong grade. Fix ONE line.\n" + NOCHEAT,
        starter: "// INPUTS: 40\nDECLARE Mark : INTEGER\nDECLARE Grade : STRING\nINPUT Mark\nIF Mark >= 80\n  THEN\n    Grade ← \"A\"\n  ELSE\n    IF Mark >= 60\n      THEN\n        Grade ← \"B\"\n      ELSE\n        IF Mark > 40\n          THEN\n            Grade ← \"C\"\n          ELSE\n            Grade ← \"U\"\n        ENDIF\n    ENDIF\nENDIF\nOUTPUT \"Grade: \", Grade\n",
        expected: "Grade: C",
        hidden: {line: "// INPUTS: 80", hash: "182f6b001e5baa11c7c5222dd628d34d9230885b90443a74b89b3dd036af23c6"}}},
      {id: "oddeven",
       py: {title: "Odd or even",
        text: "Say whether the number is odd or even.\nUse % (remainder): an even number leaves 0 when divided by 2.\nOutput exactly like: 17 is odd\n" + NOCHEAT,
        starter: "number = 17\n# your code here\n\n",
        expected: "17 is odd",
        hidden: {line: "number = 24", hash: "3e4d2d0f74d6804befa04cd7e23d8571d69f098f5e6c5159fc8ae84d6e50fe0a"}},
       pc: {title: "Odd or even (pseudocode)",
        text: "INPUT a number and say whether it is odd or even.\nUse MOD(Number, 2): an even number leaves 0.\nOutput exactly like: 17 is odd\n" + NOCHEAT,
        starter: "// INPUTS: 17\nDECLARE Number : INTEGER\nINPUT Number\n// your code here\n\n",
        expected: "17 is odd",
        hidden: {line: "// INPUTS: 24", hash: "3e4d2d0f74d6804befa04cd7e23d8571d69f098f5e6c5159fc8ae84d6e50fe0a"}}},
      {id: "dayname",
       py: {title: "Day of the week",
        text: "Day 1 is Monday and day 7 is Sunday.\nFinish the if / elif so it prints the day's name, and Not a day for any other number.\n" + NOCHEAT,
        starter: "day = 3\nif day == 1:\n    name = \"Monday\"\nelif day == 2:\n    name = \"Tuesday\"\n# finish it: days 3 to 7, then else\n\nprint(name)\n",
        expected: "Wednesday",
        hidden: {line: "day = 9", hash: "d3e510bfebd66047936e8f46fe362a5b76efcca43c4ea7f3adca2e4a72e246a3"}},
       pc: {title: "Day of the week (pseudocode)",
        text: "Day 1 is Monday and day 7 is Sunday.\nFinish the CASE so it outputs the day's name, and Not a day (OTHERWISE) for any other number.\n" + NOCHEAT,
        starter: "// INPUTS: 3\nDECLARE Day : INTEGER\nDECLARE DayName : STRING\nINPUT Day\nCASE OF Day\n  1 : DayName ← \"Monday\"\n  2 : DayName ← \"Tuesday\"\n  // finish it: days 3 to 7, then OTHERWISE\nENDCASE\nOUTPUT DayName\n",
        expected: "Wednesday",
        hidden: {line: "// INPUTS: 9", hash: "d3e510bfebd66047936e8f46fe362a5b76efcca43c4ea7f3adca2e4a72e246a3"}}}
    ]},
    {id: "for", title: "Count-controlled loops", tasks: [
      {id: "times",
       py: {title: "Times table",
        text: "Print the first 5 lines of the n times table, exactly like: 7 x 1 = 7\nUse a for loop.\n" + NOCHEAT,
        starter: "n = 7\n# your loop here\n\n",
        expected: "7 x 1 = 7\n7 x 2 = 14\n7 x 3 = 21\n7 x 4 = 28\n7 x 5 = 35",
        hidden: {line: "n = 3", hash: "15e1f1431cfe1ce06370abd1615f0e95d71a3647a8d15f04a9157db4adb08c1f"}},
       pc: {title: "Times table (pseudocode)",
        text: "INPUT N. Output the first 5 lines of the N times table, exactly like: 7 x 1 = 7\nUse a FOR loop.\n" + NOCHEAT,
        starter: "// INPUTS: 7\nDECLARE N : INTEGER\nINPUT N\n// your loop here\n\n",
        expected: "7 x 1 = 7\n7 x 2 = 14\n7 x 3 = 21\n7 x 4 = 28\n7 x 5 = 35",
        hidden: {line: "// INPUTS: 3", hash: "15e1f1431cfe1ce06370abd1615f0e95d71a3647a8d15f04a9157db4adb08c1f"}}},
      {id: "countdown",
       py: {title: "Fix it: countdown",
        text: "This should count down in 2s all the way to 0, then print Lift off!\nIt stops at 2. Fix ONE line.\n" + NOCHEAT,
        starter: "start = 10\nfor n in range(start, 0, -2):\n    print(n)\nprint(\"Lift off!\")\n",
        expected: "10\n8\n6\n4\n2\n0\nLift off!",
        hidden: {line: "start = 6", hash: "755a1e2406253a6ef6dabf7e9a3aeacfe5c53197d91151518a760eaa38583783"}},
       pc: {title: "Fix it: countdown (pseudocode)",
        text: "This should count down in 2s all the way to 0, then output Lift off!\nIt stops at 2. Fix ONE line.\n" + NOCHEAT,
        starter: "// INPUTS: 10\nDECLARE Start : INTEGER\nINPUT Start\nFOR N ← Start TO 1 STEP -2\n  OUTPUT N\nNEXT N\nOUTPUT \"Lift off!\"\n",
        expected: "10\n8\n6\n4\n2\n0\nLift off!",
        hidden: {line: "// INPUTS: 6", hash: "755a1e2406253a6ef6dabf7e9a3aeacfe5c53197d91151518a760eaa38583783"}}}
    ]},
    {id: "while", title: "Condition-controlled loops", tasks: [
      {id: "savings",
       py: {title: "Saving up",
        text: "You save the same amount every day, starting from 0.\nUse a while loop: keep adding a day's saving while saved is under 100.\nPrint how many days it took and how much was saved.\n" + NOCHEAT,
        starter: "per_day = 15\nsaved = 0\ndays = 0\n# your while loop here\n\nprint(\"Days:\", days)\nprint(\"Saved:\", saved)\n",
        expected: "Days: 7\nSaved: 105",
        hidden: {line: "per_day = 25", hash: "dedc72c34394d97b880f3103a6d708da3fe0f15a460ed5cfa7ae8d4c43ce5f27"}},
       pc: {title: "Saving up (pseudocode)",
        text: "INPUT the amount saved every day, starting from 0.\nUse a WHILE loop: keep adding a day's saving while Saved is under 100.\nOutput how many days it took and how much was saved.\n" + NOCHEAT,
        starter: "// INPUTS: 15\nDECLARE PerDay : INTEGER\nDECLARE Saved : INTEGER\nDECLARE Days : INTEGER\nINPUT PerDay\nSaved ← 0\nDays ← 0\n// your WHILE loop here\n\nOUTPUT \"Days: \", Days\nOUTPUT \"Saved: \", Saved\n",
        expected: "Days: 7\nSaved: 105",
        hidden: {line: "// INPUTS: 25", hash: "dedc72c34394d97b880f3103a6d708da3fe0f15a460ed5cfa7ae8d4c43ce5f27"}}},
      {id: "rogue",
       py: {title: "Stop at -1",
        text: "Add up the numbers until you reach -1 (a rogue value).\nDo not add the -1, or anything after it.\nUse a while loop with i as the position in the list.\n" + NOCHEAT,
        starter: "nums = [5, 12, 8, -1, 4]\ntotal = 0\ni = 0\n# your while loop here\n\nprint(\"Total:\", total)\n",
        expected: "Total: 25",
        hidden: {line: "nums = [-1, 7]", hash: "10e1d8799c6a719963488085d9db3db1e4b970ce9c730ed39a1f887eaa5c7318"}},
       pc: {title: "Stop at -1 (pseudocode)",
        text: "INPUT numbers and add them up until the rogue value -1 is input.\nDo not add the -1, or anything after it.\nUse a WHILE loop (or REPEAT ... UNTIL).\n" + NOCHEAT,
        starter: "// INPUTS: 5, 12, 8, -1, 4\nDECLARE Num : INTEGER\nDECLARE Total : INTEGER\nTotal ← 0\n// your loop here\n\nOUTPUT \"Total: \", Total\n",
        expected: "Total: 25",
        hidden: {line: "// INPUTS: -1, 7", hash: "10e1d8799c6a719963488085d9db3db1e4b970ce9c730ed39a1f887eaa5c7318"}}}
    ]},
    {id: "strings", title: "String handling", tasks: [
      {id: "shout",
       py: {title: "Upper case and length",
        text: "Print the word in capitals and how many letters it has, exactly like: PYTHON has 6 letters\nUse .upper() and len().\n" + NOCHEAT,
        starter: "word = \"python\"\n# your code here\n\n",
        expected: "PYTHON has 6 letters",
        hidden: {line: "word = \"pseudocode\"", hash: "1d06b2b984d028dc43ccf7c62fa1738d16d984265b0713f27b24d678cfc17b55"}},
       pc: {title: "Upper case and length (pseudocode)",
        text: "INPUT a word. Output it in capitals and how many letters it has, exactly like: PYTHON has 6 letters\nUse UCASE and LENGTH.\n" + NOCHEAT,
        starter: "// INPUTS: python\nDECLARE Word : STRING\nINPUT Word\n// your code here\n\n",
        expected: "PYTHON has 6 letters",
        hidden: {line: "// INPUTS: pseudocode", hash: "1d06b2b984d028dc43ccf7c62fa1738d16d984265b0713f27b24d678cfc17b55"}}},
      {id: "firstlast",
       py: {title: "First and last letter",
        text: "Print the first letter and the last letter of the word.\nThe last letter's position depends on the word's length.\n" + NOCHEAT,
        starter: "word = \"computer\"\n# your code here\n\nprint(\"First:\", first)\nprint(\"Last:\", last)\n",
        expected: "First: c\nLast: r",
        hidden: {line: "word = \"algorithm\"", hash: "35bed61cdfac35ab44020a378dc369cf9f6b66df69885b024991292206bd6a71"}},
       pc: {title: "First and last letter (pseudocode)",
        text: "INPUT a word. Output its first letter and its last letter.\nUse SUBSTRING(Word, start, length): the first letter is at position 1. The last letter's position is LENGTH(Word).\n" + NOCHEAT,
        starter: "// INPUTS: computer\nDECLARE Word : STRING\nDECLARE First : STRING\nDECLARE Last : STRING\nINPUT Word\n// your code here\n\nOUTPUT \"First: \", First\nOUTPUT \"Last: \", Last\n",
        expected: "First: c\nLast: r",
        hidden: {line: "// INPUTS: algorithm", hash: "35bed61cdfac35ab44020a378dc369cf9f6b66df69885b024991292206bd6a71"}}},
      {id: "vowels",
       py: {title: "Count the vowels",
        text: "Count the vowels (a, e, i, o, u) in the word.\nLoop through the word one letter at a time.\n" + NOCHEAT,
        starter: "word = \"education\"\ncount = 0\n# your loop here\n\nprint(\"Vowels:\", count)\n",
        expected: "Vowels: 5",
        hidden: {line: "word = \"banana\"", hash: "f15d8d90b898465e87996d0676d57fdd71a25011fee18b32835db1fa6314b768"}},
       pc: {title: "Count the vowels (pseudocode)",
        text: "INPUT a word. Count its vowels (a, e, i, o, u).\nUse a FOR loop from 1 to LENGTH(Word) and SUBSTRING(Word, I, 1) for each letter.\n" + NOCHEAT,
        starter: "// INPUTS: education\nDECLARE Word : STRING\nDECLARE Letter : STRING\nDECLARE Count : INTEGER\nINPUT Word\nCount ← 0\n// your loop here\n\nOUTPUT \"Vowels: \", Count\n",
        expected: "Vowels: 5",
        hidden: {line: "// INPUTS: banana", hash: "f15d8d90b898465e87996d0676d57fdd71a25011fee18b32835db1fa6314b768"}}}
    ]},
    {id: "algorithms", title: "Searching and validation", tasks: [
      {id: "search",
       py: {title: "Linear search",
        text: "Search the list for target. Positions start at 1.\nPrint Found at position 3 for the FIRST place it is found, or Not found (printed once).\n" + NOCHEAT,
        starter: "nums = [4, 9, 7, 2, 7]\ntarget = 7\n# your code here\n\n",
        expected: "Found at position 3",
        hidden: {line: "target = 5", hash: "e3ebaa16dd9d9b9fc107c42183fb6cf9d22927e1af03dbbdfa0ccc38e4e4ac31"}},
       pc: {title: "Linear search (pseudocode)",
        text: "INPUT the target, then the 5 numbers to search, one at a time.\nOutput Found at position 3 for the FIRST place it is found, or Not found (output once).\n" + NOCHEAT,
        starter: "// INPUTS: 7, 4, 9, 7, 2, 7\nDECLARE Target : INTEGER\nDECLARE Num : INTEGER\nDECLARE Found : BOOLEAN\nDECLARE Position : INTEGER\nINPUT Target\nFound ← FALSE\n// your FOR loop here\n\n",
        expected: "Found at position 3",
        hidden: {line: "// INPUTS: 5, 4, 9, 7, 2, 7", hash: "e3ebaa16dd9d9b9fc107c42183fb6cf9d22927e1af03dbbdfa0ccc38e4e4ac31"}}},
      {id: "range",
       py: {title: "Range check",
        text: "A mark must be from 0 to 100.\nWhile the mark is out of range, print Invalid: and the mark, then take the next entry.\nThen print the accepted mark.\n" + NOCHEAT,
        starter: "entries = [150, -5, 72]\ni = 0\nmark = entries[i]\n# your while loop here\n\nprint(\"Accepted:\", mark)\n",
        expected: "Invalid: 150\nInvalid: -5\nAccepted: 72",
        hidden: {line: "entries = [101, 0]", hash: "a82d6b5b9b38e91e0a6671eae3e1dd79c327eb910ac708003ee9eb0ef1581869"}},
       pc: {title: "Range check (pseudocode)",
        text: "A mark must be from 0 to 100.\nWhile the mark is out of range, output Invalid: and the mark, then INPUT it again.\nThen output the accepted mark.\n" + NOCHEAT,
        starter: "// INPUTS: 150, -5, 72\nDECLARE Mark : INTEGER\nINPUT Mark\n// your loop here\n\nOUTPUT \"Accepted: \", Mark\n",
        expected: "Invalid: 150\nInvalid: -5\nAccepted: 72",
        hidden: {line: "// INPUTS: 101, 0", hash: "a82d6b5b9b38e91e0a6671eae3e1dd79c327eb910ac708003ee9eb0ef1581869"}}},
      {id: "length",
       py: {title: "Length check",
        text: "A password must be 8 to 12 characters long.\nPrint Valid, Too short or Too long.\n" + NOCHEAT,
        starter: "password = \"cat123\"\n# your code here\n\n",
        expected: "Too short",
        hidden: {line: "password = \"abcdefgh\"", hash: "f5162206318ee96491108354ae7361db244d6a013aa32185216b5f15ac544f4c"}},
       pc: {title: "Length check (pseudocode)",
        text: "INPUT a password. It must be 8 to 12 characters long.\nOutput Valid, Too short or Too long.\n" + NOCHEAT,
        starter: "// INPUTS: cat123\nDECLARE Password : STRING\nINPUT Password\n// your code here\n\n",
        expected: "Too short",
        hidden: {line: "// INPUTS: abcdefgh", hash: "f5162206318ee96491108354ae7361db244d6a013aa32185216b5f15ac544f4c"}}}
    ]}
  ];
  TOPICS.forEach(tp => tp.tasks.forEach(t => { t.pc.lang = "pc"; }));
  /* the task as the grid fills the form with it */
  function forStudents(v){ const o = {}; ["lang", "title", "text", "starter", "expected", "hidden"].forEach(k => { if (v[k] != null) o[k] = v[k]; }); return o; }
  function pick(task, pc){ return forStudents(pc ? task.pc : task.py); }
  /* {topic, task, version, pc} for a version's title, or null */
  function find(title){
    for (const tp of TOPICS) for (const t of tp.tasks) {
      if (t.py.title === title) return {topic: tp, task: t, version: t.py, pc: false};
      if (t.pc.title === title) return {topic: tp, task: t, version: t.pc, pc: true};
    }
    return null;
  }
  /* the same task in the other language, or null (as LessonPlans.twin) */
  function twin(title, pc){ const f = find(title); return f && f.pc !== !!pc ? pick(f.task, pc) : null; }
  function count(){ return TOPICS.reduce((n, tp) => n + tp.tasks.length, 0); }
  const api = {TOPICS, forStudents, pick, find, twin, count};
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.TaskBank = api;
})(this);
