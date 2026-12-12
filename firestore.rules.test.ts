import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const rulesSrc = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');
const blueprint = JSON.parse(fs.readFileSync(path.resolve('firebase-blueprint.json'), 'utf8'));

test('firestore.rules enforces default deny, blueprint bounds, and Eight Pillars invariants', () => {
  assert.match(rulesSrc, /rules_version = '2';/);
  assert.match(rulesSrc, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
  assert.match(rulesSrc, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesSrc, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesSrc, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rulesSrc, /affectedKeys\(\)\.hasOnly\(/);

  // Blueprint synchronicity: callsign maxLength & avatarId pattern
  const callsignMax = blueprint.entities.PlayerProfile.properties.callsign.maxLength;
  const avatarPattern = blueprint.entities.PlayerProfile.properties.avatarId.pattern;
  assert.ok(rulesSrc.includes(`data.callsign.size() <= ${callsignMax}`));
  assert.ok(rulesSrc.includes(avatarPattern.replace(/\\/g, '\\\\')));

  // Every firestore collection in blueprint has a match block in rules
  for (const collectionPath of Object.keys(blueprint.firestore)) {
    const baseName = collectionPath.split('/')[1];
    assert.ok(rulesSrc.includes(`match /${baseName}/`), `Missing rules block for ${baseName}`);
  }

  // Non-existent leaderboard doc check by owner must not fail on null resource.data
  assert.match(rulesSrc, /match \/leaderboards\/\{userId\}[\s\S]*isOwner\(userId\) \|\| \(resource != null && existing\(\)\.isPublic == true\)/);
});
