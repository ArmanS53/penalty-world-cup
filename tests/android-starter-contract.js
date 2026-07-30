'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const cap = JSON.parse(fs.readFileSync(path.join(root, 'capacitor.config.json'), 'utf8'));
const render = fs.readFileSync(path.join(root, 'render.yaml'), 'utf8');
const setup = fs.readFileSync(path.join(root, 'ANDROID_KURULUM_MAC.command'), 'utf8');

assert(pkg.dependencies['@capacitor/core'], '@capacitor/core eksik.');
assert(pkg.dependencies['@capacitor/android'], '@capacitor/android eksik.');
assert(pkg.devDependencies['@capacitor/cli'], '@capacitor/cli eksik.');
assert.strictEqual(cap.webDir, 'public');
assert.strictEqual(cap.server.androidScheme, 'https');
assert.strictEqual(cap.server.hostname, 'localhost');
assert.strictEqual(cap.appId, 'com.armansivri.penaltygame');
assert(render.includes('https://localhost'), 'Capacitor Android origin izni render.yaml dosyasında yok.');
assert(setup.includes('npx cap add android'));
assert(setup.includes('npx cap sync android'));
assert(setup.includes('npx cap open android'));

console.log('Android starter contract test passed.');
