'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'public', 'online.html'), 'utf8');
const configSource = fs.readFileSync(path.join(root, 'public', 'app-config.js'), 'utf8');
const skillsSource = fs.readFileSync(path.join(root, 'public', 'team-skills.js'), 'utf8');
const clientSource = fs.readFileSync(path.join(root, 'public', 'online-client.js'), 'utf8');

class FakeClassList {
  constructor(initial = '') { this.values = new Set(initial.split(/\s+/).filter(Boolean)); }
  add(...names) { names.forEach(name => this.values.add(name)); }
  remove(...names) { names.forEach(name => this.values.delete(name)); }
  contains(name) { return this.values.has(name); }
  toggle(name, force) {
    if (force === true) { this.values.add(name); return true; }
    if (force === false) { this.values.delete(name); return false; }
    if (this.values.has(name)) { this.values.delete(name); return false; }
    this.values.add(name); return true;
  }
  toString() { return [...this.values].join(' '); }
}

class FakeElement {
  constructor(id, classes = '') {
    this.id = id;
    this.classList = new FakeClassList(classes);
    this.listeners = new Map();
    this.style = {};
    this.textContent = '';
    this.innerHTML = '';
    this.value = '';
    this.disabled = false;
    this.autocomplete = '';
  }
  get className() { return this.classList.toString(); }
  set className(value) { this.classList = new FakeClassList(value); }
  addEventListener(type, callback) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(callback);
  }
  dispatch(type, extra = {}) {
    const event = {target: this, preventDefault() {}, key: '', code: '', clientX: 0, clientY: 0, ...extra};
    for (const callback of this.listeners.get(type) || []) callback(event);
  }
  click() { this.dispatch('click'); }
  focus() {}
  select() {}
  closest(selector) {
    if (selector.startsWith('#') && selector.slice(1) === this.id) return this;
    return null;
  }
  getBoundingClientRect() { return {width: 1000, height: 600, left: 0, top: 0}; }
  getContext() {
    return {
      setTransform() {}, clearRect() {}, createLinearGradient() { return {addColorStop() {}}; },
      fillRect() {}, beginPath() {}, arc() {}, fill() {}, stroke() {}, moveTo() {}, lineTo() {},
      closePath() {}, save() {}, restore() {}, translate() {}, ellipse() {}, roundRect() {}, quadraticCurveTo() {},
      fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: ''
    };
  }
}

const elements = new Map();
for (const match of html.matchAll(/<[^>]*\bid="([^"]+)"[^>]*>/g)) {
  const tag = match[0];
  const id = match[1];
  const classMatch = tag.match(/\bclass="([^"]*)"/);
  elements.set(id, new FakeElement(id, classMatch ? classMatch[1] : ''));
}

const storage = () => {
  const values = new Map();
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); }
  };
};

class FakeWebSocket {
  static OPEN = 1;
  constructor(url) { this.url = url; this.readyState = 0; this.listeners = new Map(); }
  addEventListener(type, callback) { this.listeners.set(type, callback); }
  close() { this.readyState = 3; }
  send() {}
}

const windowListeners = new Map();
const context = {
  console,
  URL,
  URLSearchParams,
  AbortController,
  TextEncoder,
  document: {getElementById(id) { return elements.get(id) || null; }},
  location: {
    search: '', pathname: '/online.html', origin: 'https://pwc26-armansivri-eu-0726.onrender.com',
    hostname: 'pwc26-armansivri-eu-0726.onrender.com', protocol: 'https:', host: 'pwc26-armansivri-eu-0726.onrender.com', href: ''
  },
  history: {replaceState() {}},
  localStorage: storage(),
  sessionStorage: storage(),
  WebSocket: FakeWebSocket,
  fetch: async () => ({ok: true, status: 200, async json() { return {ok: true, regions: context.window.PWC_CONFIG.regions}; }}),
  navigator: {clipboard: {async writeText() {}}},
  performance: {now: () => 0},
  devicePixelRatio: 1,
  requestAnimationFrame() { return 1; },
  setTimeout,
  clearTimeout,
  setInterval() { return 1; },
  clearInterval() {},
  confirm() { return true; }
};
context.window = {
  PWC_CONFIG: undefined,
  scrollTo() {},
  addEventListener(type, callback) { windowListeners.set(type, callback); },
  location: context.location
};
context.globalThis = context;

vm.createContext(context);
vm.runInContext(configSource, context, {filename: 'app-config.js'});
vm.runInContext(skillsSource, context, {filename: 'team-skills.js'});
vm.runInContext(clientSource, context, {filename: 'online-client.js'});

const el = id => elements.get(id);
assert(el('accountModal').classList.contains('hidden'), 'Hesap modalı başlangıçta kapalı olmalı.');

el('createBtn').click();
assert(!el('accountModal').classList.contains('hidden'), 'Hesapsız oda kur tıklaması giriş modalını açmalı.');
assert.strictEqual(el('authTitle').textContent, 'Giriş Yap');

el('registerTabBtn').click();
assert.strictEqual(el('authTitle').textContent, 'Yeni Hesap Oluştur');
assert.strictEqual(el('authSubmitBtn').textContent, 'HESAP OLUŞTUR');
assert(el('registerTabBtn').classList.contains('active'), 'Kayıt ol sekmesi aktif olmalı.');
assert(!el('loginTabBtn').classList.contains('active'), 'Giriş sekmesi pasif olmalı.');

el('loginTabBtn').click();
assert.strictEqual(el('authTitle').textContent, 'Giriş Yap');
assert.strictEqual(el('authSubmitBtn').textContent, 'GİRİŞ YAP');

el('authCloseBtn').click();
assert(el('accountModal').classList.contains('hidden'), 'Kapat düğmesi modalı kapatmalı.');

el('registerOpenBtn').click();
assert(!el('accountModal').classList.contains('hidden'), 'Kayıt Ol düğmesi modalı açmalı.');
assert.strictEqual(el('authTitle').textContent, 'Yeni Hesap Oluştur');

el('authCloseBtn').click();
el('showJoinBtn').click();
assert(!el('joinRow').classList.contains('hidden'), 'Kodla katıl satırı açılmalı.');
el('joinBtn').click();
assert(!el('accountModal').classList.contains('hidden'), 'Hesapsız odaya katıl tıklaması giriş modalını açmalı.');

assert(el('menuSkillCard').innerHTML.includes('İsabet'), 'Takım yetenek kartı oluşturulmadı.');
assert(el('curvePanel').classList.contains('hidden'), 'Maç başlamadan falso paneli gizli olmalı.');
assert(el('heightPanel').classList.contains('hidden'), 'Maç başlamadan yükseklik paneli gizli olmalı.');
assert(el('heightUpBtn') && el('heightDownBtn'), 'W/S yükseklik düğmeleri eksik.');
console.log('UI smoke test passed: auth, rooms, team ratings and curve and independent height controls are wired.');
