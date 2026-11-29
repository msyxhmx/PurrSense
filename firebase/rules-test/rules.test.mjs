// Firestore security rules test. Run from the repo root:
//   cd firebase/rules-test && npm install && npm test
// It starts the Firestore emulator (needs Java 21+) and checks that users can only reach their own data.
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { readFileSync } from "fs";
import { doc, setDoc, getDoc, collection, addDoc, getDocs, query, orderBy, limit } from "firebase/firestore";
const env = await initializeTestEnvironment({ projectId: "demo-purrsense",
  firestore: { rules: readFileSync(new URL("../firestore.rules", import.meta.url), "utf8"), host: "127.0.0.1", port: 8080 } });
const alice = env.authenticatedContext("alice").firestore();
const bob = env.authenticatedContext("bob").firestore();
const anon = env.unauthenticatedContext().firestore();
// Documents shaped like the ones the apps write; firestore.rules validates every field.
const cat = { name: "Mochi", appearance: "grey tabby", embedding: [0.1, 0.2], createdAt: Date.now() };
const reading = { mood: "positive", moodConfidence: 0.8, grimaceTotal: 1, painScore: 3,
  grimace: { ears: 1, eyes: 0, muzzle: 0, whiskers: 0, head: 0 }, signs: [], careNote: "",
  brains: { See: "CLOUD" }, createdAt: Date.now() };
const t = async (name, p) => { try { await p; console.log("PASS", name); } catch (e) { console.log("FAIL", name, e.message); process.exitCode = 1; } };
await t("owner adds cat", assertSucceeds(setDoc(doc(alice, "users/alice/cats/c1"), cat)));
await t("owner adds reading", assertSucceeds(addDoc(collection(alice, "users/alice/cats/c1/readings"), reading)));
await t("owner reading to 'unknown' cat", assertSucceeds(addDoc(collection(alice, "users/alice/cats/unknown/readings"), reading)));
await t("owner lists cats ordered", assertSucceeds(getDocs(query(collection(alice, "users/alice/cats"), orderBy("createdAt")))));
await t("owner recent readings", assertSucceeds(getDocs(query(collection(alice, "users/alice/cats/c1/readings"), orderBy("createdAt", "desc"), limit(14)))));
await t("other user cannot read", assertFails(getDoc(doc(bob, "users/alice/cats/c1"))));
await t("other user cannot write", assertFails(setDoc(doc(bob, "users/alice/cats/x"), { name: "evil" })));
await t("other user cannot list", assertFails(getDocs(collection(bob, "users/alice/cats"))));
await t("signed-out cannot read", assertFails(getDoc(doc(anon, "users/alice/cats/c1"))));
await t("top-level collection denied", assertFails(setDoc(doc(alice, "other/x"), { a: 1 })));
await t("users collection list denied", assertFails(getDocs(collection(alice, "users"))));
await env.cleanup();
