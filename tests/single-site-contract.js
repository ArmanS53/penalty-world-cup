'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'public', 'online.html'), 'utf8');
const client = fs.readFileSync(path.join(root, 'public', 'online-client.js'), 'utf8');
const config = fs.readFileSync(path.join(root, 'public', 'app-config.js'), 'utf8');
const render = fs.readFileSync(path.join(root, 'render.yaml'), 'utf8');

const idSet = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]));
const referencedIds = new Set([...client.matchAll(/\$\('([^']+)'\)/g)].map(match => match[1]));
const missingIds = [...referencedIds].filter(id => !idSet.has(id));
assert.deepStrictEqual(missingIds, [], `HTML içinde eksik element id'leri: ${missingIds.join(', ')}`);

const configIndex = html.indexOf('app-config.js?v=11.0.0');
const skillsIndex = html.indexOf('team-skills.js?v=11.0.0');
const clientIndex = html.indexOf('online-client.js?v=11.0.0');
assert(configIndex >= 0 && skillsIndex > configIndex && clientIndex > skillsIndex, 'app-config.js ve team-skills.js, online-client.js dosyasından önce yüklenmelidir.');

assert(config.includes("publicSite: 'https://pwc26-armansivri-eu-0726.onrender.com'"), 'Tek public site adresi yapılandırılmamış.');
assert(client.includes('const PUBLIC_SITE_ORIGIN='), 'Tek site origin yardımcı kodu bulunamadı.');
assert(client.includes('`${base}/online.html?room=${room.code}&region=${selectedRegionId}`'), 'Davet bağlantısı tek site üzerinden oluşturulmuyor.');
assert(!client.includes('`${remoteOrigin}/online.html?room=${room.code}`'), 'Davet bağlantısı hâlâ bölgesel siteyi kullanıyor.');

for (const id of ['loginOpenBtn', 'registerOpenBtn', 'loginTabBtn', 'registerTabBtn', 'authSubmitBtn', 'authCloseBtn']) {
  assert(idSet.has(id), `${id} bulunamadı.`);
}
assert(client.includes("$('registerTabBtn').addEventListener('click',()=>setAuthMode('register'))"), 'Kayıt ol sekmesi bağlı değil.');
assert(client.includes("$('loginTabBtn').addEventListener('click',()=>setAuthMode('login'))"), 'Giriş sekmesi bağlı değil.');
assert(client.includes("$('createBtn').addEventListener('click',()=>requireAccount(createRoomAction))"), 'Oda kur hesabı zorunlu kılmıyor.');
assert(client.includes("$('joinBtn').addEventListener('click',()=>requireAccount(joinRoomAction))"), 'Odaya katıl hesabı zorunlu kılmıyor.');
assert(!client.includes("if(!account)openAuth('login');"), 'Sayfa açılır açılmaz hesap penceresi zorla açılmamalı.');

assert(client.includes("send({type:'shot',aimX:game.aimX,curve:game.curve,power:game.power,height:game.height})"), 'Online şut mesajı falso, güç ve bağımsız yükseklik değerini göndermiyor.');
assert(client.includes("quadraticCurveTo"), 'Kavisli nişan oku bulunamadı.');
assert(fs.existsSync(path.join(root, 'data', 'team-skills.json')), 'Takım yetenek verisi bulunamadı.');

for (const region of ['frankfurt', 'singapore', 'virginia']) {
  assert(render.includes(`region: ${region}`), `${region} bölgesi render.yaml içinde yok.`);
}
assert(!/^databases:/m.test(render), 'Bu Blueprint yeni bir ücretsiz veritabanı oluşturmamalı.');
assert(render.includes('DATABASE_URL') && render.includes('sync: false'), 'Mevcut veritabanı için DATABASE_URL istenmiyor.');

console.log('Single-site contract test passed.');
