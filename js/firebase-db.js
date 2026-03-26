/* =============================================
   FIREBASE-DB.JS — Banco de dados em nuvem
   Lumini CarreiraPro
   
   Substitui o localStorage pelo Firestore.
   O resto do app.js continua igual (síncrono),
   pois os dados são carregados no boot e mantidos
   em cache. Cada save sincroniza com o Firebase.
============================================= */

// ─── SDK Firebase via CDN ───────────────────
import { initializeApp }       from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getFirestore, collection, doc, getDocs, setDoc, deleteDoc, writeBatch, onSnapshot }
  from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// ─── Configuração do projeto ─────────────────
const firebaseConfig = {
  apiKey:            "AIzaSyBgYnN2kT83IedPJhgKpB774xDkXwZpy4o",
  authDomain:        "lumini-carreira.firebaseapp.com",
  projectId:         "lumini-carreira",
  storageBucket:     "lumini-carreira.firebasestorage.app",
  messagingSenderId: "483549844411",
  appId:             "1:483549844411:web:24db994b07c450ed436a9e"
};

const firebaseApp = initializeApp(firebaseConfig);
const db          = getFirestore(firebaseApp);

// ─── Versão dos dados demo ───────────────────
// Mude este número sempre que alterar o DEMO_EMPLOYEES
// para forçar re-população automática no próximo boot.
const DATA_VERSION = 'v3.2-2026-fix';

// ─── Cache em memória ────────────────────────
// O app.js lê/escreve aqui de forma síncrona.
// O Firebase sincroniza em background.
window._cache = {
  employees:   [],
  careers:     [],
  evaluations: [],
  excecoes:    []
};

window._dbReady = false; // true quando o boot terminou

// ─── Carrega coleção do Firestore ────────────
async function loadCollection(name) {
  const snap = await getDocs(collection(db, name));
  return snap.docs.map(d => ({ ...d.data(), id: d.id }));
}

// ─── Salva array inteiro via batch ───────────
async function persistCollection(name, arr) {
  try {
    const batch = writeBatch(db);
    arr.forEach(item => {
      const ref = doc(db, name, String(item.id));
      // Firestore não aceita undefined — limpa antes
      const clean = JSON.parse(JSON.stringify(item));
      batch.set(ref, clean, { merge: true });
    });
    await batch.commit();
  } catch(e) {
    console.error(`[Firebase] Erro ao salvar ${name}:`, e);
  }
}

// ─── Apaga e re-insere uma coleção inteira ───
async function wipeAndSeed(name, data) {
  try {
    // Apaga todos os documentos existentes
    const snap = await getDocs(collection(db, name));
    const batch = writeBatch(db);
    snap.docs.forEach(d => batch.delete(d.ref));
    await batch.commit();
    // Re-insere com dados frescos
    if (data.length > 0) {
      await persistCollection(name, data);
    }
    console.log(`✅ ${name} re-populado com ${data.length} registros.`);
  } catch(e) {
    console.error(`[Firebase] Erro ao resetar ${name}:`, e);
  }
}

// ─── Popula banco verificando versão e contagem ──
async function seedIfEmpty() {
  const demoEmps  = window.DEMO_EMPLOYEES || [];
  const demoCars  = window.DEMO_CAREERS   || [];

  console.log(`[Seed] DEMO_EMPLOYEES disponíveis: ${demoEmps.length}`);
  console.log(`[Seed] DEMO_CAREERS disponíveis: ${demoCars.length}`);

  // Verifica versão salva no Firestore
  let storedVersion = null;
  try {
    const verSnap = await getDocs(collection(db, '_meta'));
    const verDoc  = verSnap.docs.find(d => d.id === 'version');
    if (verDoc) storedVersion = verDoc.data().v;
    console.log(`[Seed] Versão no Firebase: ${storedVersion} | Versão atual: ${DATA_VERSION}`);
  } catch(e) { console.warn('[Seed] Sem _meta:', e.message); }

  const needsReseed = storedVersion !== DATA_VERSION;

  // Verifica contagem atual
  const empSnap = await getDocs(collection(db, 'employees'));
  const carSnap = await getDocs(collection(db, 'careers'));

  console.log(`[Seed] Employees no Firebase: ${empSnap.size} | Esperado: ${demoEmps.length}`);

  // Re-popula employees se: versão mudou OU quantidade errada OU está vazio
  if (needsReseed || empSnap.size === 0 || empSnap.size < demoEmps.length - 2) {
    console.log(`🌱 Re-populando employees (${empSnap.size} → ${demoEmps.length})...`);
    await wipeAndSeed('employees', demoEmps);
  } else {
    console.log(`✔️ Employees OK (${empSnap.size} registros)`);
  }

  // Re-popula careers se vazio ou versão mudou
  if (carSnap.size === 0 || needsReseed) {
    console.log(`🌱 Re-populando careers (${carSnap.size} → ${demoCars.length})...`);
    await wipeAndSeed('careers', demoCars);
  } else {
    console.log(`✔️ Careers OK (${carSnap.size} registros)`);
  }

  // Salva versão atual
  try {
    const vRef = doc(db, '_meta', 'version');
    await setDoc(vRef, { v: DATA_VERSION, updatedAt: Date.now() });
    console.log(`📌 Versão ${DATA_VERSION} salva.`);
  } catch(e) { console.warn('[Seed] Erro ao salvar versão:', e.message); }

  console.log('✅ Firebase pronto!');
}

// ─── Reset manual (para usar no console do browser) ──
window.resetFirebaseData = async function() {
  console.log('🔄 Resetando todos os dados no Firebase...');
  showLoadingScreen(true);
  await wipeAndSeed('employees',   window.DEMO_EMPLOYEES   || []);
  await wipeAndSeed('careers',     window.DEMO_CAREERS     || []);
  await wipeAndSeed('evaluations', []);
  await wipeAndSeed('excecoes',    []);
  console.log('✅ Reset concluído! Recarregando...');
  setTimeout(() => location.reload(), 1500);
};

// ─── BOOT: carrega tudo e inicializa app ─────
window.initFirebase = async function() {
  try {
    // Mostra loading
    showLoadingScreen(true);

    // Popula se estiver vazio
    await seedIfEmpty();

    // Carrega tudo para o cache
    const [emps, cars, evals, excs] = await Promise.all([
      loadCollection('employees'),
      loadCollection('careers'),
      loadCollection('evaluations'),
      loadCollection('excecoes')
    ]);

    window._cache.employees   = emps;
    window._cache.careers     = cars;
    window._cache.evaluations = evals;
    window._cache.excecoes    = excs;

    window._dbReady = true;

    // Escuta mudanças em tempo real (outros usuários)
    listenRealtime();

    // Esconde loading, mostra login e inicia o app
    showLoadingScreen(false);
    const loginPage = document.getElementById('page-login');
    if (loginPage) loginPage.style.display = '';
    window.bootApp(); // chamado pelo app.js

  } catch(e) {
    console.error('[Firebase] Erro no boot:', e);
    showLoadingScreen(false, true);
  }
};

// ─── Listener tempo real ─────────────────────
function listenRealtime() {
  // Funcionários
  onSnapshot(collection(db, 'employees'), snap => {
    if (!window._dbReady) return;
    window._cache.employees = snap.docs.map(d => ({ ...d.data(), id: d.id }));
    // Atualiza badge de notificações se app estiver rodando
    if (window.currentUser && window.updateNotifBadge) {
      window.updateNotifBadge();
      window.updateExcecoesBadges && window.updateExcecoesBadges();
    }
    // Re-renderiza página atual se for uma das afetadas
    if (window.currentPage && window.refreshCurrentPage) {
      window.refreshCurrentPage();
    }
  });

  // Exceções
  onSnapshot(collection(db, 'excecoes'), snap => {
    if (!window._dbReady) return;
    window._cache.excecoes = snap.docs.map(d => ({ ...d.data(), id: d.id }));
    if (window.updateExcecoesBadges) window.updateExcecoesBadges();
    if (window.currentPage && window.refreshCurrentPage) {
      window.refreshCurrentPage();
    }
  });

  // Avaliações
  onSnapshot(collection(db, 'evaluations'), snap => {
    if (!window._dbReady) return;
    window._cache.evaluations = snap.docs.map(d => ({ ...d.data(), id: d.id }));
    if (window.currentPage && window.refreshCurrentPage) {
      window.refreshCurrentPage();
    }
  });
}

// ─── FUNÇÕES SÍNCRONAS (usadas pelo app.js) ──
// O app.js chama essas funções como se fossem síncronas.
// Elas leem/escrevem no cache e salvam no Firebase em background.

window.getEmployees = function() {
  return window._cache.employees || [];
};
window.saveEmployees = function(arr) {
  window._cache.employees = arr;
  persistCollection('employees', arr);
};

window.getCareers = function() {
  return window._cache.careers || [];
};
window.saveCareers = function(arr) {
  window._cache.careers = arr;
  persistCollection('careers', arr);
};

window.getEvaluations = function() {
  return window._cache.evaluations || [];
};
window.saveEvaluations = function(arr) {
  window._cache.evaluations = arr;
  persistCollection('evaluations', arr);
};

window.getExcecoes = function() {
  return window._cache.excecoes || [];
};
window.saveExcecoes = function(arr) {
  window._cache.excecoes = arr;
  persistCollection('excecoes', arr);
};

// ─── Tela de loading ─────────────────────────
function showLoadingScreen(show, error = false) {
  let el = document.getElementById('firebase-loading');
  if (!el) return;
  if (show) {
    el.classList.remove('hidden');
  } else {
    if (error) {
      el.innerHTML = `
        <div style="text-align:center;color:white">
          <div style="font-size:48px;margin-bottom:16px">⚠️</div>
          <h3 style="font-size:20px;margin-bottom:8px">Erro de conexão</h3>
          <p style="font-size:14px;opacity:0.8;margin-bottom:20px">Verifique sua internet e recarregue a página.</p>
          <button onclick="location.reload()" style="background:white;color:#272F6D;border:none;padding:10px 24px;border-radius:8px;font-weight:700;cursor:pointer;font-size:14px">
            🔄 Tentar novamente
          </button>
        </div>`;
    } else {
      el.classList.add('hidden');
    }
  }
}

// ─── Auto-inicialização ───────────────────────
// Módulos ES rodam após scripts síncronos, então o data.js já foi carregado
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => window.initFirebase());
} else {
  window.initFirebase();
}

export default {};
