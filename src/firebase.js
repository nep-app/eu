import { initializeApp } from 'firebase/app';
import { getAuth, browserLocalPersistence, setPersistence, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, setDoc, deleteField, addDoc, collection } from 'firebase/firestore';
import { getStorage, connectStorageEmulator } from 'firebase/storage';

// MODO DE TESTE (`npm run teste`): a app liga-se a uma base de dados a fingir que
// corre só na máquina onde se está a trabalhar — contas e dados inventados, nada
// toca nos dados verdadeiros. Só existe em desenvolvimento (import.meta.env.DEV):
// a app publicada nunca entra aqui, mesmo que alguém defina a variável.
const MODO_TESTE = import.meta.env.DEV && import.meta.env.VITE_USE_EMULATORS === '1';

const firebaseConfig = MODO_TESTE ? {
  apiKey: 'teste', authDomain: 'localhost', projectId: 'demo-jeep',
  storageBucket: 'demo-jeep.appspot.com', appId: 'teste',
} : {
  apiKey:            import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain:        import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId:         import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket:     import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId:             import.meta.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
if (MODO_TESTE) connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
setPersistence(auth, browserLocalPersistence);
export const db = getFirestore(app);
if (MODO_TESTE) connectFirestoreEmulator(db, '127.0.0.1', 8080);
export const storage = getStorage(app);
if (MODO_TESTE) connectStorageEmulator(storage, '127.0.0.1', 9199);

// A conta demo NUNCA notifica o admin nem lhe envia mensagens de verdade — é uma
// demonstração. Todos os envios para o admin passam por estas funções (ponto único).
const ehDemo = () => auth.currentUser?.email === "demo@jeep.app";
export async function notifyAdmin(payload) {
  if (ehDemo()) return null;
  return addDoc(collection(db, "adminNotificacoes"), payload);
}
export async function sendAdminMessage(payload) {
  if (ehDemo()) return null;
  return addDoc(collection(db, "messages"), payload);
}

// Dynamic import — só carrega firebase/messaging quando chamado, nunca ao iniciar a app
export async function getMessagingInstance() {
  try {
    const { getMessaging, isSupported } = await import("firebase/messaging");
    const ok = await isSupported();
    return ok ? getMessaging(app) : null;
  } catch {
    return null;
  }
}

// O Firebase só entrega ao onBackgroundMessage do service worker quando a
// aba não está em foco — com a app aberta, as mensagens (data-only) chegam
// aqui em vez disso. Sem isto, um push enviado enquanto a app está aberta
// desaparece sem mostrar nada.
let pushForegroundOuvido = false;
async function escutarPushEmPrimeiroPlano(messaging) {
  if (pushForegroundOuvido) return;
  pushForegroundOuvido = true;
  const { onMessage } = await import("firebase/messaging");
  onMessage(messaging, async payload => {
    const d = payload.data || {};
    if (Notification.permission !== "granted") return;
    // Mostra a notificação através do service worker — new Notification()
    // só funciona no desktop; no Android rebenta ("Illegal constructor"),
    // por isso com a app aberta no telemóvel o aviso nunca aparecia.
    try {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification(d.title || "JEEP EDUCA+", {
        body:  d.body  || "",
        icon:  d.icon  || "/eu/logo.png",
        badge: d.badge || "/eu/logo.png",
        // Etiqueta própria por aviso — com uma fixa, um aviso novo apagava o anterior.
        tag:   "jeep-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8),
        renotify: true,
        data:  { link: d.link || "/eu/" },
      });
    } catch {}
  });
}

// ID curto e determinístico para um token, usado como chave no mapa de
// dispositivos. Assim cada aparelho (PC, telemóvel...) guarda o SEU token
// sem apagar o dos outros — o mesmo utilizador pode receber push em vários
// sítios ao mesmo tempo.
function idDispositivo(token) {
  let h = 0;
  for (let i = 0; i < token.length; i++) h = (Math.imul(h, 31) + token.charCodeAt(i)) | 0;
  return "d" + (h >>> 0).toString(36);
}

// Ao sair da conta, tira o token DESTE aparelho da ficha de quem está a sair.
// Sem isto, um telemóvel onde alguém entrou uma vez continuava a receber os
// pushes dessa pessoa para sempre — mesmo com outra conta a usar o aparelho.
export async function removerPushDesteAparelho(username) {
  if (!username) return;
  try {
    const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;
    if (!vapidKey) return;
    if (!("serviceWorker" in navigator) || !("Notification" in window)) return;
    if (Notification.permission !== "granted") return;   // nunca ativou aqui: nada a tirar
    const swReg = await navigator.serviceWorker.getRegistration();
    if (!swReg) return;
    const messaging = await getMessagingInstance();
    if (!messaging) return;
    const { getToken } = await import("firebase/messaging");
    const token = await getToken(messaging, { vapidKey, serviceWorkerRegistration: swReg });
    if (!token) return;
    await setDoc(doc(db, "fcmTokens", username), {
      tokens: { [idDispositivo(token)]: deleteField() },
    }, { merge: true });
  } catch (_) { /* sair nunca pode falhar por causa disto */ }
}

// O token de um aparelho não é eterno: o browser troca-o de tempos a tempos.
// Se isso acontecer enquanto a app está fechada, o token guardado deixa de
// servir e os pushes param — sem ninguém dar por nada, porque a app continua a
// funcionar. Para evitar isso, revalidamos sempre que a app volta ao ecrã (no
// máximo uma vez por dia, para não andar a escrever à toa).
export async function revalidarPush(username) {
  if (!username) return;
  try {
    const chave = `pushRevalidado_${username}`;
    const ultimo = Number(localStorage.getItem(chave) || 0);
    if (Date.now() - ultimo < 24 * 60 * 60 * 1000) return;
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    const res = await registarPushNotifications(username);
    if (res?.ok) localStorage.setItem(chave, String(Date.now()));
  } catch (_) { /* nunca estraga nada se falhar */ }
}

// Pede permissão e guarda o token FCM para este username — chamado tanto
// pelo JovensApp (jovens + conta teresa) como pelo TeresaAdmin (conta admin),
// que são componentes completamente separados. Devolve { ok, reason } para
// quem chamar (ex: botão manual no Perfil) poder mostrar o resultado real
// em vez de falhar sempre em silêncio.
export async function registarPushNotifications(username) {
  const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;
  if (!username)  return { ok:false, reason:"sem-username" };
  if (!vapidKey)  return { ok:false, reason:"sem-vapid-key" };
  if (!("serviceWorker" in navigator)) return { ok:false, reason:"sem-service-worker" };
  if (!("Notification" in window))     return { ok:false, reason:"sem-notification-api" };

  try {
    if (Notification.permission !== "granted") {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return { ok:false, reason:`permissao-${perm}` };
    }
    const swReg = await navigator.serviceWorker.ready;
    const messaging = await getMessagingInstance();
    if (!messaging) return { ok:false, reason:"messaging-nao-suportado" };
    const { getToken } = await import("firebase/messaging");
    const token = await getToken(messaging, { vapidKey, serviceWorkerRegistration: swReg });
    if (!token) return { ok:false, reason:"sem-token" };
    // Guarda o token dentro de um mapa por dispositivo (merge:true funde as
    // chaves, por isso ativar num aparelho não apaga o token de outro). O
    // campo antigo "token" (um só por utilizador) é removido de vez.
    await setDoc(doc(db, "fcmTokens", username), {
      tokens: { [idDispositivo(token)]: { token, updatedAt: Date.now() } },
      token: deleteField(),
    }, { merge: true });
    escutarPushEmPrimeiroPlano(messaging);
    return { ok:true };
  } catch (err) {
    console.error("registarPushNotifications falhou:", err);
    const detalhe = [err?.name, err?.code, err?.message].filter(Boolean).join(" | ");
    return { ok:false, reason: detalhe || "erro-desconhecido" };
  }
}

// ── Repor a password de um jovem (só a conta admin) ───────────────────
// Chama a Cloud Function `reporPassword`: o cliente não pode mudar a password
// de outra pessoa, só o servidor. Devolve { ok } ou { ok:false, erro }.
export async function reporPasswordJovem(username, novaPassword) {
  try {
    const { getFunctions, httpsCallable } = await import("firebase/functions");
    const fns = getFunctions(app, "europe-west1");
    await httpsCallable(fns, "reporPassword")({ username, novaPassword });
    return { ok: true };
  } catch (err) {
    return { ok: false, erro: err?.message || "Não foi possível repor a password." };
  }
}
