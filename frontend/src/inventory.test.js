import test from 'node:test';
import assert from 'node:assert/strict';
import { addSightings, partKey } from './inventory.js';

// Replays a live session the way useInventory.recordLesson does: each tutor message carries a
// `parts` name list, a part is "newly joined" when its key wasn't in the previous message, and the
// toast fires for every key that appears in inventory.parts that wasn't there before. We record one
// entry in `notifications` per message that adds at least one part — exactly the toast's trigger.
function runSession(messages) {
  let parts = {};
  let listed = null; // keys named in the previous message; null before the first
  const notifications = [];
  for (const names of messages) {
    const first = listed === null;
    const joined = names.filter((name) => first || !listed.has(partKey(name)));
    listed = new Set(names.map(partKey));
    const before = new Set(Object.keys(parts));
    parts = addSightings(parts, joined, { now: Date.now(), first });
    const added = Object.keys(parts).filter((k) => !before.has(k));
    if (added.length) notifications.push(added);
  }
  return { parts, notifications };
}

const SIX = ["Arduino UNO R3", "breadboard", "red LED", "330 ohm resistor", "jumper wire", "USB cable"];

test('start with 0 inventory, add all 6 one message at a time: 6 parts, 6 notifications', () => {
  const { parts, notifications } = runSession(SIX.map((name) => [name]));
  assert.equal(Object.keys(parts).length, 6);
  assert.equal(notifications.length, 6);
  assert.equal(notifications.flat().length, 6);
});

test('start with 0 inventory, all 6 named in one message: 6 parts, one batch notification', () => {
  const { parts, notifications } = runSession([SIX]);
  assert.equal(Object.keys(parts).length, 6);
  assert.equal(notifications.length, 1);
  assert.equal(notifications[0].length, 6);
});

test('re-seeing a part already in inventory adds nothing and does not re-notify', () => {
  // "Red LEDs" normalises to the same key as "red LED", so it must not create a second part.
  const { parts, notifications } = runSession([["red LED"], ["red LED"], ["Red LEDs"]]);
  assert.equal(Object.keys(parts).length, 1);
  assert.equal(notifications.length, 1);
});
