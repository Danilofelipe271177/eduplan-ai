const fs = require('fs');
let code = fs.readFileSync('app/static/js/views/SecondBrain.jsx', 'utf8');
const lines = code.split('\n');

// Insert after line 621 (index 620): {selectedGraphClass && (() => {
// We add defaultSkills and secondSkill after this line
// Line 621 is at index 620

// The new lines to insert
const newLines = [
  '              const defaultSkills = ["h1", "h2", "h3", "h4", "h5", "h6"];',
  '              const secondSkill = "h3";',
  ''
];

// Insert at position 621 (after index 620, which is line 621)
lines.splice(621, 0, ...newLines);

const newCode = lines.join('\n');
fs.writeFileSync('app/static/js/views/SecondBrain.jsx', newCode);
console.log('Added defaultSkills and secondSkill after IIFE opens');

// Verify
let c = fs.readFileSync('app/static/js/views/SecondBrain.jsx', 'utf8');
const clines = c.split('\n');
for (let i = 618; i <= 630 && i < clines.length; i++) {
  console.log((i+1) + ':', clines[i].substring(0, 80));
}