// Practice texts. Hindi (Mangal / Kruti Dev) modes come in Week 6.
export const MODES = [
  { id: 'home', label: 'Home row (beginners)' },
  { id: 'eng', label: 'English sentences' },
  { id: 'cpct', label: 'CPCT-style paragraph' },
  { id: 'code', label: 'Code: HTML & JavaScript' },
];

export const TEXTS = {
  home: [
    'asdf jkl; asdf jkl; fjfj dkdk slsl a;a;',
    'sad lad fad all fall ask flask dad lass',
    'a lad asks dad; a lass falls; all sad lads',
  ],
  eng: [
    'A computer is an electronic machine that takes input, processes it and gives output.',
    'The keyboard and mouse are input devices. The monitor and printer are output devices.',
    'Always save your work with Ctrl and S before you close a file.',
  ],
  cpct: [
    'Information technology has changed the way we work and learn. Today many government services are available online, so every citizen should know how to use a computer and the internet safely.',
    'Madhya Pradesh conducts the CPCT exam to check computer skills and typing speed. Regular practice of a few minutes every day improves both speed and accuracy.',
  ],
  code: [
    '<h1>Hello World</h1>\n<p>My first web page</p>',
    'let total = 0;\nfor (let i = 1; i <= 5; i++) {\n  total = total + i;\n}\nconsole.log(total);',
    '<a href="index.html">Home</a>\n<img src="logo.png" alt="Logo">',
  ],
};
