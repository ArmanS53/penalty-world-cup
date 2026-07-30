'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8');

for (const id of [
  'offlineSkillCard','offlineCurvePanel','offlineCurveLeftBtn',
  'offlineCurveRightBtn','offlineCurveDot','offlineCurveLabel',
  'offlineHeightPanel','offlineHeightDownBtn','offlineHeightUpBtn','offlineHeightFill','offlineHeightLabel',
  'powerTrack','powerFill','kickBtn'
]) {
  assert(html.includes(`id="${id}"`), `Offline arayüzünde ${id} eksik.`);
}
assert(html.includes('team-skills.js?v=11.0.0'), 'Offline oyun takım yetenek dosyasını yüklemiyor.');
assert(html.includes('function adjustOfflineHeight'), 'Offline W/S yükseklik kontrol fonksiyonu eksik.');
assert(html.includes('if(key==="w")'), 'Offline W yükseklik kontrolü eksik.');
assert(html.includes('if(key==="s")'), 'Offline S yükseklik kontrolü eksik.');
assert(html.includes('function adjustOfflineCurve'), 'Offline falso kontrol fonksiyonu eksik.');
assert(html.includes('quadraticCurveTo'), 'Offline kavisli nişan oku eksik.');
assert(html.includes('Math.sin(Math.PI*t)*(anim.curve||0)'), 'Offline şut uçuşunda falso fiziği eksik.');
assert(html.includes('TEAMS.forEach(team=>{team.strength=teamSkill(team.id).overall})'), 'Turnuva takım güçleri yeni ratinglere bağlı değil.');


for (const binding of [
  'byId("settingsBtn").addEventListener',
  'byId("hubSettingsBtn").addEventListener',
  'byId("startTournamentBtn").addEventListener',
  'byId("hubMenuBtn").addEventListener',
  'byId("newTournamentBtn").addEventListener',
  'document.querySelectorAll("[data-back-menu]")'
]) {
  assert(html.includes(binding), `Offline arayüz bağlantısı eksik: ${binding}`);
}
assert(html.includes('newTournament();'), 'Turnuvayı Başlat butonu newTournament fonksiyonunu çağırmıyor.');

console.log('Offline skill contract test passed: ratings, curve, height, tournament and settings controls are present.');
