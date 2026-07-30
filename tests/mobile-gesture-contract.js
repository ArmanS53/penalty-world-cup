'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.join(__dirname, '..');
const offline = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8');
const online = fs.readFileSync(path.join(root, 'public', 'online-client.js'), 'utf8');

for (const source of [offline, online]) {
  assert(source.includes('navigator.maxTouchPoints'), 'Dokunmatik cihaz tespiti eksik.');
  assert(source.includes('pointer: coarse'), 'Telefon/coarse pointer tespiti eksik.');
  assert(source.includes('pointerType'), 'Dokunma olayları pointerType ile ayrılmıyor.');
  assert(source.includes('startCurve'), 'Yatay kaydırma başlangıç falso değeri eksik.');
  assert(source.includes('startHeight'), 'Dikey kaydırma başlangıç yükseklik değeri eksik.');
  assert(source.includes('startHeight-dy/heightRange'), 'Yukarı/aşağı kaydırma yükseklik ayarına bağlanmamış.');
  assert(source.includes('startCurve+dx/curveRange'), 'Sağa/sola kaydırma falso ayarına bağlanmamış.');
}

assert(offline.includes('if(key==="w")'), 'Offline masaüstü W kontrolü kaybolmuş.');
assert(offline.includes('if(key==="s")'), 'Offline masaüstü S kontrolü kaybolmuş.');
assert(offline.includes('if(e.key==="ArrowLeft")'), 'Offline masaüstü falso kontrolü kaybolmuş.');
assert(online.includes("if(key==='w')"), 'Online masaüstü W kontrolü kaybolmuş.');
assert(online.includes("if(key==='s')"), 'Online masaüstü S kontrolü kaybolmuş.');
assert(online.includes("if(e.key==='ArrowLeft')"), 'Online masaüstü falso kontrolü kaybolmuş.');

assert(offline.includes('Dokun: nişan · ↑/↓ kaydır: yükseklik · ←/→ kaydır: falso'));
assert(online.includes('Dokun: nişan · ↑/↓ kaydır: yükseklik · ←/→ kaydır: falso'));

console.log('Mobile gesture contract test passed: touch-only height and curve gestures with unchanged desktop controls.');
