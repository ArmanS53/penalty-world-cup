'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.join(__dirname, '..');
const renderer = fs.readFileSync(path.join(root, 'public', 'realistic-renderer.js'), 'utf8');
const offline = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8');
const onlineHtml = fs.readFileSync(path.join(root, 'public', 'online.html'), 'utf8');
const onlineJs = fs.readFileSync(path.join(root, 'public', 'online-client.js'), 'utf8');

for (const fn of ['drawStadium','drawGoal','drawKeeper','drawKicker','drawKickerBack','drawFirstPersonGloves','drawBall','drawFrameFinish']) {
  assert(renderer.includes(`function ${fn}`), `Renderer fonksiyonu eksik: ${fn}`);
}
assert(renderer.includes('const cache = new Map()'), 'Statik stadyum önbelleği eksik.');
assert(renderer.includes('createRadialGradient'), 'Gerçekçi ışık/gölge gradientleri eksik.');
assert(renderer.includes('NATIONS CUP'), 'Stadyum reklam panoları eksik.');

const offlineRendererIndex = offline.indexOf('realistic-renderer.js?v=11.0.0');
const offlineInlineIndex = offline.indexOf('<script>', offlineRendererIndex);
assert(offlineRendererIndex >= 0 && offlineRendererIndex < offlineInlineIndex, 'Offline renderer ana oyun kodundan önce yüklenmiyor.');
assert(offline.includes('visuals.drawKickerBack'), 'Offline şut ekranında gerçekçi şutör kullanılmıyor.');
assert(offline.includes('visuals.drawKeeper'), 'Offline şut ekranında gerçekçi kaleci kullanılmıyor.');
assert(offline.includes('visuals.drawFirstPersonGloves'), 'Offline kaleci eldivenleri yeni renderer kullanmıyor.');

const onlineRendererIndex = onlineHtml.indexOf('realistic-renderer.js?v=11.0.0');
const onlineClientIndex = onlineHtml.indexOf('online-client.js?v=11.0.0');
assert(onlineRendererIndex >= 0 && onlineRendererIndex < onlineClientIndex, 'Online renderer client kodundan önce yüklenmiyor.');
assert(onlineJs.includes('visuals.drawKickerBack'), 'Online şut ekranında gerçekçi şutör kullanılmıyor.');
assert(onlineJs.includes('visuals.drawKeeper'), 'Online şut ekranında gerçekçi kaleci kullanılmıyor.');
assert(onlineJs.includes('visuals.drawBall'), 'Online gerçekçi top rendererı kullanılmıyor.');

console.log('Realistic graphics contract test passed: stadium, human players, goalkeeper, gloves and ball are wired.');
