// Acesso ao Firebase sem SDK (bem mais leve no celular):
// - leitura em tempo real pela API REST com streaming (EventSource);
// - escrita com fetch;
// - login do admin pela API REST do Firebase Auth.
const env = import.meta.env
const API_KEY = env.VITE_FIREBASE_API_KEY
const DB_URL = env.VITE_FIREBASE_DATABASE_URL
const EMULADOR = env.VITE_USE_EMULATOR === '1'

export const configurado = Boolean(API_KEY && DB_URL)

/** Monta a URL REST de um caminho do banco (mantém parâmetros como ?ns= do emulador). */
function urlDb(caminho = '', params = {}) {
  const u = new URL(DB_URL)
  const base = u.origin + u.pathname.replace(/\/$/, '')
  const q = new URLSearchParams(u.search)
  for (const [k, v] of Object.entries(params)) q.set(k, v)
  const qs = q.toString()
  return `${base}/${caminho}.json${qs ? `?${qs}` : ''}`
}

/* ---------------- Leitura em tempo real ---------------- */

const vazio = (v) => v == null || (typeof v === 'object' && Object.keys(v).length === 0)

/** Aplica `dados` em `caminho` dentro da árvore, sem mutar (null apaga). */
function aplicar(raiz, caminho, dados) {
  const partes = caminho.split('/').filter(Boolean)
  if (!partes.length) return vazio(dados) ? null : dados
  const [p, ...resto] = partes
  const atual = raiz && typeof raiz === 'object' ? { ...raiz } : {}
  const filho = aplicar(atual[p], resto.join('/'), dados)
  if (vazio(filho)) delete atual[p]
  else atual[p] = filho
  return vazio(atual) ? null : atual
}

/** Escuta o documento inteiro (é pequeno) e chama cb a cada mudança. */
export function ouvirBanco(cb, onErro) {
  let raiz = null
  let fonte = null

  function abrir() {
    fonte = new EventSource(urlDb())
    fonte.addEventListener('put', (ev) => {
      const { path, data } = JSON.parse(ev.data)
      raiz = aplicar(raiz, path, data)
      cb(raiz || {})
    })
    fonte.addEventListener('patch', (ev) => {
      const { path, data } = JSON.parse(ev.data)
      for (const [k, v] of Object.entries(data || {})) raiz = aplicar(raiz, `${path}/${k}`, v)
      cb(raiz || {})
    })
    fonte.addEventListener('cancel', () => onErro?.(new Error('Sem permissão para ler os dados.')))
    // em erro de rede o EventSource reconecta sozinho e recebe tudo de novo
  }

  // Em segundo plano por mais de 1 min, fecha a conexão (o plano gratuito tem limite de
  // conexões simultâneas). Ao voltar, reabre e recebe tudo atualizado.
  let timer = null
  function aoVoltar() {
    clearTimeout(timer)
    if (document.visibilityState === 'hidden') {
      timer = setTimeout(() => fonte?.close(), 60_000)
    } else if (fonte?.readyState === EventSource.CLOSED) {
      abrir()
    }
  }

  abrir()
  document.addEventListener('visibilitychange', aoVoltar)
  return () => {
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', aoVoltar)
    fonte?.close()
  }
}

/* ---------------- Escrita ---------------- */

/* Freio local contra cliques repetidos: mais de 6 ações em 1 minuto bloqueia o aparelho
   por 5 minutos (o admin não tem limite). Não impede quem mexe por fora do site, mas
   segura o "clica sem parar" e protege a cota gratuita do Firebase. */
const CHAVE_LIMITE = 'futebol.limite'
const LIMITE = { acoes: 6, janela: 60_000, bloqueio: 5 * 60_000 }

function lerLimite() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_LIMITE)) || {}
  } catch {
    return {}
  }
}

/** Minutos que faltam do bloqueio (0 = liberado). */
export function bloqueadoPor() {
  const { ate = 0 } = lerLimite()
  return sessao || ate <= Date.now() ? 0 : Math.ceil((ate - Date.now()) / 60_000)
}

function conferirLimite() {
  if (sessao) return
  const falta = bloqueadoPor()
  if (falta) throw new Error(`muitas ações seguidas. Aguarde ${falta} min e tente de novo.`)
  const agora = Date.now()
  const t = (lerLimite().t || []).filter((x) => agora - x < LIMITE.janela)
  t.push(agora)
  if (t.length > LIMITE.acoes) {
    localStorage.setItem(CHAVE_LIMITE, JSON.stringify({ ate: agora + LIMITE.bloqueio }))
    throw new Error(`muitas ações seguidas. Aguarde ${LIMITE.bloqueio / 60_000} min e tente de novo.`)
  }
  localStorage.setItem(CHAVE_LIMITE, JSON.stringify({ t }))
}

async function requisicao(metodo, caminho, corpo) {
  conferirLimite()
  const token = await tokenAtual()
  let r
  try {
    r = await fetch(urlDb(caminho, token ? { auth: token } : {}), { method: metodo, body: JSON.stringify(corpo) })
  } catch {
    throw new Error('sem conexão com a internet')
  }
  if (!r.ok) {
    const erro = await r.json().catch(() => ({}))
    throw new Error(/permission/i.test(erro.error || '') ? 'sem permissão (os dados mudaram? tente de novo)' : erro.error || `erro ${r.status}`)
  }
}

/** Escrita atômica em vários caminhos: { 'jogos/2026-12-04/valor': 10, ... } */
export const atualizar = (caminhos) => requisicao('PATCH', '', caminhos)

export const VAGAS_CADASTRO = 5

/**
 * Jogador novo pede cadastro: ocupa uma das 5 vagas de espera (cadastros/v1..v5; chaves com letra para o Firebase não virar lista) até o admin
 * aprovar ou recusar. Enquanto isso o nome não aparece para ninguém. Devolve { id, nome }.
 */
export async function pedirCadastro(db, nome) {
  const limpo = nome.trim().slice(0, 30)
  const ocupadas = Object.keys(db.cadastros || {})
  const livres = Array.from({ length: VAGAS_CADASTRO }, (_, i) => `v${i + 1}`).filter((v) => !ocupadas.includes(v))
  if (!livres.length) throw new Error('LOTADO')
  const id = crypto.randomUUID().slice(0, 8)
  for (const vaga of livres) {
    try {
      await requisicao('PUT', `cadastros/${vaga}`, { id, nome: limpo, em: Date.now() })
      return { id, nome: limpo }
    } catch (e) {
      // outra pessoa pegou a vaga ao mesmo tempo: tenta a próxima
      if (!/permiss/i.test(e.message)) throw e
    }
  }
  throw new Error('LOTADO')
}

/** Cadastra um jogador direto (só o admin pode). Devolve { id, nome }. */
export async function criarJogador(nome) {
  const id = crypto.randomUUID().slice(0, 8)
  const limpo = nome.trim().slice(0, 30)
  await requisicao('PUT', `jogadores/${id}`, { nome: limpo })
  return { id, nome: limpo }
}

/* ---------------- Login do admin ---------------- */

const CHAVE_SESSAO = 'futebol.admin'
const AUTH = EMULADOR ? 'http://127.0.0.1:9099/' : 'https://'
const ouvintes = new Set()
let sessao = lerSessao()

function lerSessao() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_SESSAO))
  } catch {
    return null
  }
}

function definirSessao(s) {
  sessao = s
  if (s) localStorage.setItem(CHAVE_SESSAO, JSON.stringify(s))
  else localStorage.removeItem(CHAVE_SESSAO)
  ouvintes.forEach((cb) => cb(s ? { uid: s.uid } : null))
}

/** Escuta login/logout do admin. Retorna a função para parar de escutar. */
export function ouvirAuth(cb) {
  ouvintes.add(cb)
  cb(sessao ? { uid: sessao.uid } : null)
  return () => ouvintes.delete(cb)
}

export async function entrarAdmin(email, senha) {
  const r = await fetch(`${AUTH}identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: senha, returnSecureToken: true }),
  })
  const d = await r.json()
  if (!r.ok) throw new Error(d.error?.message || 'falha no login')
  definirSessao({ uid: d.localId, idToken: d.idToken, refreshToken: d.refreshToken, exp: Date.now() + d.expiresIn * 1000 })
}

export function sairAdmin() {
  definirSessao(null)
}

/** Token do admin válido (renova quando vence, a cada 1 h). Null para jogadores. */
async function tokenAtual() {
  if (!sessao) return null
  if (Date.now() < sessao.exp - 60_000) return sessao.idToken
  const r = await fetch(`${AUTH}securetoken.googleapis.com/v1/token?key=${API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: sessao.refreshToken }),
  })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) {
    definirSessao(null)
    throw new Error('sessão do admin expirou, entre de novo')
  }
  definirSessao({ uid: d.user_id, idToken: d.id_token, refreshToken: d.refresh_token, exp: Date.now() + d.expires_in * 1000 })
  return sessao.idToken
}
