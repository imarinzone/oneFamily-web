// Temporary connectivity probe: verifies the web SDK can reach the named
// Firestore database. Unauthenticated reads must fail with permission-denied
// (proving the database exists), not not-found.
import { initializeApp } from "firebase/app";
import { doc, getDoc, initializeFirestore } from "firebase/firestore";

const databaseId = "ai-studio-android-18b947f5-a54c-4756-8c11-b9c56ee3687f";
const app = initializeApp({
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
});

const db = initializeFirestore(app, {}, databaseId);
try {
  await getDoc(doc(db, "users", "connectivity-probe"));
  console.log("UNEXPECTED: read succeeded without auth");
} catch (error) {
  console.log("code:", error.code);
  console.log("message:", String(error.message).slice(0, 200));
}
const wrongDb = initializeFirestore(app, {}, "does-not-exist-database");
try {
  await getDoc(doc(wrongDb, "users", "connectivity-probe"));
  console.log("UNEXPECTED: wrong database read succeeded");
} catch (error) {
  console.log("wrong-db code:", error.code);
}
process.exit(0);
