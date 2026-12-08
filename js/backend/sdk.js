// Einzige Stelle, die das Firebase-SDK lädt. Version hier zentral ändern.
export { initializeApp } from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-app.js';
export {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  signOut, sendPasswordResetEmail,
} from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-auth.js';
export {
  initializeFirestore, persistentLocalCache, collection, doc, getDoc, getDocs, setDoc,
  writeBatch, runTransaction, query, orderBy, limit, Bytes,
} from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-firestore.js';
