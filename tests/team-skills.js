'use strict';

const assert = require('assert');
const {ratings, version, basis} = require('../team-skills');

const expectedTeams = [
  'MEX','RSA','KOR','CZE','CAN','BIH','QAT','SUI','BRA','MAR','HAI','SCO',
  'USA','PAR','AUS','TUR','GER','CUW','CIV','ECU','NED','JPN','SWE','TUN',
  'BEL','EGY','IRN','NZL','ESP','CPV','KSA','URU','FRA','SEN','IRQ','NOR',
  'ARG','ALG','AUT','JOR','POR','COD','UZB','COL','ENG','CRO','GHA','PAN'
];

assert.strictEqual(version, '2026-07-20');
assert(typeof basis === 'string' && basis.includes('FIFA'));
assert.strictEqual(Object.keys(ratings).length, expectedTeams.length);

for (const id of expectedTeams) {
  const skill = ratings[id];
  assert(skill, `${id} yetenek verisi eksik.`);
  for (const key of ['overall','accuracy','power','curve','composure','keeper']) {
    assert(Number.isInteger(skill[key]), `${id}.${key} tam sayı değil.`);
    assert(skill[key] >= 60 && skill[key] <= 99, `${id}.${key} geçersiz: ${skill[key]}`);
  }
}

assert(ratings.ESP.accuracy > ratings.HAI.accuracy);
assert(ratings.NOR.power > ratings.JPN.power);
assert(ratings.BRA.curve > ratings.PAN.curve);
assert(ratings.ARG.composure > ratings.CAN.composure);

console.log('Team skills test passed: 48 teams, six attributes and balance checks.');
