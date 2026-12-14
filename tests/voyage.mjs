import assert from 'node:assert/strict';
import { COSMIC_LANDMARKS as stops } from '../js/data.js';
import { duration, last, position, exponent, pathAt, timeAt, magnification } from '../js/voyage.js';

assert.equal(pathAt(0),0);
assert.equal(pathAt(duration),last);
for (const [i,stop] of stops.entries()) {
  assert.equal(position(stop.exp),i);
  assert.ok(Math.abs(pathAt(timeAt(i))-i)<1e-5);
  assert.ok(Math.abs(magnification(i,i)-1)<1e-10);
  if (i===0 || i===last) continue;
  const t=timeAt(i), h=.0001;
  const rate=dt=>Math.log(magnification(i,pathAt(t+dt)))/dt;
  assert.ok(Math.abs(rate(-h)-rate(h))<.001, 'speed jump at '+i);
}
for (let frame=1; frame<=duration*60; frame++) {
  const time=frame/60, p=pathAt(time);
  assert.ok(p>pathAt((frame-1)/60));
  assert.ok(Math.abs(position(exponent(p))-p)<1e-8);
  assert.ok(Math.abs(timeAt(p)-time)<1e-5);
}
console.log(stops.length+' landmarks, '+duration+' seconds, continuous in both directions');
