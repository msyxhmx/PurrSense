// Run from the firebase/tests folder:
//   npm i -D @firebase/rules-unit-testing firebase
//   firebase emulators:exec --only firestore "node --test"   (run from the project root, with
//   the "emulators" block added to firebase.json)
import { readFileSync } from 'node:fs';
import { before, after, beforeEach, test } from 'node:test';
import {
  initializeTestEnvironment, assertSucceeds, assertFails,
} from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc } from 'firebase/firestore';

let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'purrsense-rules-test',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
  });
});
after(() => env.cleanup());
beforeEach(() => env.clearFirestore());

const alice = () => env.authenticatedContext('alice').firestore();
const bob = () => env.authenticatedContext('bob').firestore();
const anon = () => env.unauthenticatedContext().firestore();

const cat = (over = {}) => ({
  name: 'Mochi', appearance: 'grey tabby', embedding: [0.1, 0.2, 0.3],
  createdAt: Date.now(), ...over,
});

// Shape written by Android (explicit nulls) and iOS (deep keys omitted).
const readingAndroid = (over = {}) => ({
  mood: 'neutral', moodConfidence: 0.7, grimaceTotal: 3, painScore: 5,
  grimace: { ears: 1, eyes: 1, muzzle: 1, whiskers: 0, head: 0 },
  signs: ['squinting'], careNote: 'Keep watching.',
  deepUrgency: null, deepSummary: null,
  brains: { See: 'CLOUD', Who: 'ON_DEVICE' }, createdAt: Date.now(), ...over,
});
const readingIos = (over = {}) => {
  const r = readingAndroid(over);
  delete r.deepUrgency; delete r.deepSummary;
  return r;
};

const catPath = (db, uid, id = 'c1') => doc(db, `users/${uid}/cats/${id}`);
const readingPath = (db, uid, catId = 'c1', id = 'r1') =>
  doc(db, `users/${uid}/cats/${catId}/readings/${id}`);

// ---- Access control ----
test('owner can create and read their own cat', async () => {
  await assertSucceeds(setDoc(catPath(alice(), 'alice'), cat()));
  await assertSucceeds(getDoc(catPath(alice(), 'alice')));
});

test("another user cannot read or write someone else's cat", async () => {
  await env.withSecurityRulesDisabled(c => setDoc(catPath(c.firestore(), 'alice'), cat()));
  await assertFails(getDoc(catPath(bob(), 'alice')));
  await assertFails(setDoc(catPath(bob(), 'alice'), cat()));
});

test('unauthenticated access is denied', async () => {
  await assertFails(getDoc(catPath(anon(), 'alice')));
  await assertFails(setDoc(catPath(anon(), 'alice'), cat()));
});

test('writing directly under users/{uid} or other paths is denied', async () => {
  await assertFails(setDoc(doc(alice(), 'users/alice'), { x: 1 }));
  await assertFails(setDoc(doc(alice(), 'users/alice/other/x'), { x: 1 }));
});

// ---- Cat validation ----
test('cat: unknown field rejected', async () => {
  await assertFails(setDoc(catPath(alice(), 'alice'), cat({ isAdmin: true })));
});
test('cat: missing field rejected', async () => {
  const c = cat(); delete c.appearance;
  await assertFails(setDoc(catPath(alice(), 'alice'), c));
});
test('cat: oversized name and embedding rejected', async () => {
  await assertFails(setDoc(catPath(alice(), 'alice'), cat({ name: 'x'.repeat(51) })));
  await assertFails(setDoc(catPath(alice(), 'alice'), cat({ embedding: new Array(5000).fill(0.1) })));
});
test('cat: empty embedding allowed (old cats)', async () => {
  await assertSucceeds(setDoc(catPath(alice(), 'alice'), cat({ embedding: [] })));
});
test('cat: createdAt far in the future rejected', async () => {
  await assertFails(setDoc(catPath(alice(), 'alice'), cat({ createdAt: Date.now() + 10 * 86400000 })));
});

// ---- Reading validation ----
test('reading: Android-shaped (null deep fields) accepted', async () => {
  await assertSucceeds(setDoc(readingPath(alice(), 'alice'), readingAndroid()));
});
test('reading: iOS-shaped (deep fields omitted) accepted', async () => {
  await assertSucceeds(setDoc(readingPath(alice(), 'alice'), readingIos()));
});
test('reading: with Deep Check accepted', async () => {
  await assertSucceeds(setDoc(readingPath(alice(), 'alice'),
    readingAndroid({ deepUrgency: 'vet_soon', deepSummary: 'Possible discomfort.' })));
});
test('reading under catId "unknown" accepted even though no cat doc exists', async () => {
  await assertSucceeds(setDoc(readingPath(alice(), 'alice', 'unknown'), readingAndroid()));
});
test('reading: painScore 11 and grimaceTotal -1 rejected', async () => {
  await assertFails(setDoc(readingPath(alice(), 'alice'), readingAndroid({ painScore: 11 })));
  await assertFails(setDoc(readingPath(alice(), 'alice'), readingAndroid({ grimaceTotal: -1 })));
});
test('reading: grimace unit of 3 rejected', async () => {
  await assertFails(setDoc(readingPath(alice(), 'alice'),
    readingAndroid({ grimace: { ears: 3, eyes: 0, muzzle: 0, whiskers: 0, head: 0 } })));
});
test('reading: unknown field rejected', async () => {
  await assertFails(setDoc(readingPath(alice(), 'alice'), readingAndroid({ photoUrl: 'x' })));
});
test('reading: cannot be edited after creation', async () => {
  await assertSucceeds(setDoc(readingPath(alice(), 'alice'), readingAndroid()));
  await assertFails(setDoc(readingPath(alice(), 'alice'), readingAndroid({ painScore: 0 })));
});
test("reading: another user cannot read or create", async () => {
  await env.withSecurityRulesDisabled(c =>
    setDoc(readingPath(c.firestore(), 'alice'), readingAndroid()));
  await assertFails(getDoc(readingPath(bob(), 'alice')));
  await assertFails(setDoc(readingPath(bob(), 'alice', 'c1', 'r2'), readingAndroid()));
});