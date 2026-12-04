// Inicialização do Firebase + helpers de escrita.
import { initializeApp } from 'firebase/app'
import { getDatabase, ref, onValue, update, set, connectDatabaseEmulator } from 'firebase/database'

const env = import.meta.env

export const configurado = Boolean(env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_DATABASE_URL)

let app = null
let db = null

if (configurado) {
  app = initializeApp({
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    databaseURL: env.VITE_FIREBASE_DATABASE_URL,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    appId: env.VITE_FIREBASE_APP_ID,
  })
  db = getDatabase(app)

  // Só para desenvolvimento local com o Firebase Emulator (VITE_USE_EMULATOR=1).
  if (env.VITE_USE_EMULATOR === '1') connectDatabaseEmulator(db, '127.0.0.1', 9000)
}

/** Escuta o documento inteiro (é pequeno) e chama cb a cada mudança. */
export function ouvirBanco(cb, onErro) {
  return onValue(ref(db), (snap) => cb(snap.val() || {}), onErro)
}

/** Escrita atômica em vários caminhos: { 'jogos/2026-12-04/valor': 10, ... } */
export function atualizar(caminhos) {
  return update(ref(db), caminhos)
}

export function gravar(caminho, valor) {
  return set(ref(db, caminho), valor)
}

// O módulo de login só é baixado na área admin, deixando o site dos jogadores mais leve.
let authPromise = null
function carregarAuth() {
  authPromise ||= import('firebase/auth').then((m) => {
    const auth = m.getAuth(app)
    if (env.VITE_USE_EMULATOR === '1') {
      m.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
    }
    return { m, auth }
  })
  return authPromise
}

/** Escuta login/logout do admin. Retorna a função para parar de escutar. */
export function ouvirAuth(cb) {
  let parar = () => {}
  let cancelado = false
  carregarAuth().then(({ m, auth }) => {
    if (!cancelado) parar = m.onAuthStateChanged(auth, cb)
  })
  return () => {
    cancelado = true
    parar()
  }
}

export async function entrarAdmin(email, senha) {
  const { m, auth } = await carregarAuth()
  return m.signInWithEmailAndPassword(auth, email, senha)
}

export async function sairAdmin() {
  const { m, auth } = await carregarAuth()
  return m.signOut(auth)
}

/** Cadastra um jogador novo e devolve { id, nome }. */
export async function criarJogador(nome) {
  const id = crypto.randomUUID().slice(0, 8)
  const limpo = nome.trim().slice(0, 30)
  await set(ref(db, `jogadores/${id}`), { nome: limpo })
  return { id, nome: limpo }
}
