/* =============================================
   FIREBASE CONFIG — Lumini CarreiraPro
   Banco de dados em nuvem (Firestore)
============================================= */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getFirestore,
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  onSnapshot,
  query,
  orderBy
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBgYnN2kT83IedPJhgKpB774xDkXwZpy4o",
  authDomain: "lumini-carreira.firebaseapp.com",
  projectId: "lumini-carreira",
  storageBucket: "lumini-carreira.firebasestorage.app",
  messagingSenderId: "483549844411",
  appId: "1:483549844411:web:24db994b07c450ed436a9e"
};

const app = initializeApp(firebaseConfig);
const db  = getFirestore(app);

/* ─── Cache local para performance ─── */
window._dbCache = {
  employees:   null,
  careers:     null,
  evaluations: null,
  excecoes:    null
};

/* ─── Helper: busca coleção inteira ─── */
async function getCollection(name) {
  if (window._dbCache[name]) return window._dbCache[name];
  const snap = await getDocs(collection(db, name));
  const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  window._dbCache[name] = data;
  return data;
}

/* ─── Helper: salva/atualiza documento ─── */
async function saveDoc(colName, id, data) {
  await setDoc(doc(db, colName, id), data, { merge: true });
  window._dbCache[colName] = null; // invalida cache
}

/* ─── Helper: deleta documento ─── */
async function deleteDocument(colName, id) {
  await deleteDoc(doc(db, colName, id));
  window._dbCache[colName] = null;
}

/* ─── Helper: salva array inteiro (batch) ─── */
async function saveCollection(colName, arr) {
  const batch = writeBatch(db);
  arr.forEach(item => {
    const ref = doc(db, colName, String(item.id));
    batch.set(ref, item, { merge: true });
  });
  await batch.commit();
  window._dbCache[colName] = null;
}

/* ─── Verifica se coleção está vazia ─── */
async function isCollectionEmpty(name) {
  const snap = await getDocs(collection(db, name));
  return snap.empty;
}

/* ─── Popula banco com dados demo (apenas 1x) ─── */
async function seedDatabaseIfEmpty() {
  try {
    const empEmpty  = await isCollectionEmpty('employees');
    const carEmpty  = await isCollectionEmpty('careers');
    const evalEmpty = await isCollectionEmpty('evaluations');

    if (empEmpty) {
      console.log('🌱 Populando funcionários...');
      await saveCollection('employees', DEMO_EMPLOYEES);
    }
    if (carEmpty) {
      console.log('🌱 Populando carreiras...');
      await saveCollection('careers', DEMO_CAREERS);
    }
    if (evalEmpty && DEMO_EVALUATIONS.length > 0) {
      console.log('🌱 Populando avaliações...');
      await saveCollection('evaluations', DEMO_EVALUATIONS);
    }
    console.log('✅ Banco de dados pronto!');
  } catch(e) {
    console.error('Erro ao popular banco:', e);
  }
}

/* ─── EMPLOYEES ─── */
async function getEmployees() {
  return await getCollection('employees');
}
async function saveEmployees(arr) {
  await saveCollection('employees', arr);
}
async function saveEmployee(emp) {
  await saveDoc('employees', emp.id, emp);
  window._dbCache['employees'] = null;
}

/* ─── CAREERS ─── */
async function getCareers() {
  return await getCollection('careers');
}
async function saveCareers(arr) {
  await saveCollection('careers', arr);
}

/* ─── EVALUATIONS ─── */
async function getEvaluations() {
  return await getCollection('evaluations');
}
async function saveEvaluations(arr) {
  await saveCollection('evaluations', arr);
}

/* ─── EXCEÇÕES ─── */
async function getExcecoes() {
  return await getCollection('excecoes');
}
async function saveExcecoes(arr) {
  await saveCollection('excecoes', arr);
}

/* ─── Listener tempo real para notificações ─── */
function listenEmployees(callback) {
  return onSnapshot(collection(db, 'employees'), snap => {
    const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    window._dbCache['employees'] = data;
    callback(data);
  });
}

function listenExcecoes(callback) {
  return onSnapshot(collection(db, 'excecoes'), snap => {
    const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    window._dbCache['excecoes'] = data;
    callback(data);
  });
}

export {
  db,
  getEmployees, saveEmployees, saveEmployee,
  getCareers,   saveCareers,
  getEvaluations, saveEvaluations,
  getExcecoes,  saveExcecoes,
  seedDatabaseIfEmpty,
  listenEmployees, listenExcecoes
};
