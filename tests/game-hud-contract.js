'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.join(__dirname, '..');
const offline = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8');
const onlineHtml = fs.readFileSync(path.join(root, 'public', 'online.html'), 'utf8');
const onlineJs = fs.readFileSync(path.join(root, 'public', 'online-client.js'), 'utf8');
const hint = 'A/D nişan · W/S yükseklik · ←/→ falso';

assert(offline.includes(`id="offlineControlHint" class="game-control-hint">${hint}</div>`));
assert(onlineHtml.includes(`id="onlineControlHint" class="game-control-hint">${hint}</div>`));

for (const id of ['offlineSkillCard','offlineCurvePanel','offlineHeightPanel']) {
  assert(new RegExp(`id="${id}"[^>]*class="[^"]*hidden`).test(offline), `${id} gizli değil.`);
}
for (const id of ['gameSkillCard','curvePanel','heightPanel']) {
  assert(new RegExp(`id="${id}"[^>]*class="[^"]*hidden`).test(onlineHtml), `${id} gizli değil.`);
}

assert(offline.includes('curvePanel.classList.add("hidden")'));
assert(offline.includes('heightPanel.classList.add("hidden")'));
assert(offline.includes('skillCard.classList.add("hidden")'));
assert(onlineJs.includes("$('curvePanel').classList.add('hidden')"));
assert(onlineJs.includes("$('heightPanel').classList.add('hidden')"));
assert(onlineJs.includes("$('gameSkillCard').classList.add('hidden')"));

assert(!offline.includes('şut özellikleri: İsabet'));
assert(!offline.includes('Yükseklik ${elevationLabel(currentShootout.height)}'));
assert(!onlineJs.includes('Yükseklik ${heightText(game.height)}'));

console.log('Game HUD contract test passed: fixed top-right hint and clean gameplay HUD.');
