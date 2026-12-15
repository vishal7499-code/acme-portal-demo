// Reads a CSV file (from Excel: File → Save As → "CSV UTF-8") into rows.
// Handles quoted fields with commas, quotes and line breaks.
export function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  const s = text.replace(/^﻿/, '');
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i];
    if (quoted) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i += 1;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((v) => v.trim()));
}

const HEADER = {
  chapter: 'chapter', topic: 'chapter',
  question: 'question', questions: 'question',
  option_a: 'a', 'option a': 'a', a: 'a',
  option_b: 'b', 'option b': 'b', b: 'b',
  option_c: 'c', 'option c': 'c', c: 'c',
  option_d: 'd', 'option d': 'd', d: 'd',
  answer: 'answer', correct: 'answer', 'correct answer': 'answer',
  explanation: 'explanation',
};

// CSV text -> [{ chapter, question, a, b, c, d, answer, explanation }]
export function csvToQuestions(text) {
  const [header = [], ...rest] = parseCSV(text);
  const keys = header.map((h) => HEADER[h.trim().toLowerCase()] || null);
  if (!keys.includes('question')) throw new Error('The first row must have column names: chapter, question, option_a … option_d, answer, explanation');
  return rest.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] || '').trim()]).filter(([k]) => k)));
}

export const QUESTION_TEMPLATE =
  'chapter,question,option_a,option_b,option_c,option_d,answer,explanation\n' +
  'Computer Basics,What is the full form of CPU?,Central Processing Unit,Computer Power Unit,Central Program Utility,Control Processing Unit,A,CPU is the brain of the computer.\n' +
  'MS Word,Which shortcut makes text bold?,Ctrl+I,Ctrl+B,Ctrl+U,Ctrl+S,B,\n';

export function downloadText(name, text) {
  const url = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
