// Regras de negócio puras (sem Firebase): datas, totais, virada de mês, links.

const TZ = 'America/Sao_Paulo'

/** Data de hoje em São Paulo no formato AAAA-MM-DD. */
export function hoje() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date())
}

/** Mês corrente em São Paulo no formato AAAA-MM. */
export function mesCorrente() {
  return hoje().slice(0, 7)
}

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

/** '2026-12-04' -> '04/12 (sex)' */
export function formatarData(iso) {
  if (!iso) return ''
  const [a, m, d] = iso.split('-').map(Number)
  const dia = DIAS[new Date(Date.UTC(a, m - 1, d)).getUTCDay()]
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')} (${dia})`
}

/** '2026-12-04' -> 'sex, 04/12' */
export function dataCurta(iso) {
  const f = formatarData(iso)
  return `${f.slice(7, -1)}, ${f.slice(0, 5)}`
}

/** '2026-11' -> 'novembro/2026' */
export function formatarMes(aaaamm) {
  const [a, m] = aaaamm.split('-').map(Number)
  const nome = new Date(Date.UTC(a, m - 1, 1)).toLocaleDateString('pt-BR', { month: 'long', timeZone: 'UTC' })
  return `${nome}/${a}`
}

const fmtBRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export const brl = (v) => fmtBRL.format(Number(v) || 0)

/** 12.5 -> '12,50' (para campos de valor) */
export const valorParaCampo = (v) => (v == null || v === '' ? '' : Number(v).toFixed(2).replace('.', ','))

/** Link que o admin manda no grupo. */
export function linkDoDia(data) {
  return `${location.origin}${location.pathname}#/dia/${data}`
}

export function mensagemWhatsApp(data, valor) {
  return `⚽ Society Pay ${formatarData(data).slice(0, 5)} — ${brl(valor)} por pessoa. Paga e registra aqui: ${linkDoDia(data)}`
}

export function nomeDe(db, id) {
  return db.jogadores?.[id]?.nome || '(removido)'
}

/** Jogadores ordenados por nome: [{ id, nome }] */
export function listaJogadores(db) {
  return Object.entries(db.jogadores || {})
    .map(([id, j]) => ({ id, nome: j.nome }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}

/** O jogador é goleiro neste jogo? (um por time: jogo.goleiros = { A: id, B: id }) */
export const ehGoleiro = (jogo, id) => Boolean(id) && (jogo?.goleiros?.A === id || jogo?.goleiros?.B === id)

/** Pedidos de cadastro esperando o admin: [{ vaga, id, nome, em }] */
export const listaCadastros = (db) =>
  Object.entries(db.cadastros || {})
    .filter(([, c]) => c?.id)
    .map(([vaga, c]) => ({ vaga, ...c }))
    .sort((a, b) => a.em - b.em)

/** Datas dos jogos, da mais recente para a mais antiga. */
export function datasDosJogos(db) {
  return Object.keys(db.jogos || {}).sort().reverse()
}

export const timeA = (jogo) => Object.values(jogo?.times?.A || {})
export const timeB = (jogo) => Object.values(jogo?.times?.B || {})
export const emTime = (jogo, id) => timeA(jogo).includes(id) || timeB(jogo).includes(id)
export const temTimes = (jogo) => timeA(jogo).length + timeB(jogo).length > 0

/** 'pago' | 'pendente' | 'devendo' (jogou e não registrou) | null (não participou) */
export function statusNoJogo(jogo, id) {
  const p = jogo?.pagamentos?.[id]
  if (p) return p.status
  return emTime(jogo, id) ? 'devendo' : null
}

/** Participantes = quem está num time + quem registrou pagamento. */
export function participantes(jogo) {
  return [...new Set([...timeA(jogo), ...timeB(jogo), ...Object.keys(jogo?.pagamentos || {})])]
}

export function resumoJogo(jogo) {
  const valor = Number(jogo?.valor) || 0
  const pessoas = participantes(jogo)
  const pagos = pessoas.filter((id) => jogo.pagamentos?.[id]?.status === 'pago').length
  return {
    pessoas: pessoas.length,
    pagos,
    esperado: valor * pessoas.length,
    recebido: valor * pagos,
    pendente: valor * (pessoas.length - pagos),
  }
}

export const chaveDivida = (jogadorId, data) => `${jogadorId}_${data}`

/** Dívidas: [{ chave, jogador, data, valor, status, pagoPor }] ordenadas por data. */
export function listaDividas(db, jogadorId) {
  return Object.entries(db.devedores || {})
    .map(([chave, d]) => ({ chave, ...d }))
    .filter((d) => !jogadorId || d.jogador === jogadorId)
    .sort((a, b) => a.data.localeCompare(b.data))
}

/**
 * Virada de mês: monta um único update atômico que
 *  1. move para `devedores` os pagamentos pendentes e quem jogou sem pagar,
 *  2. apaga os jogos dos meses anteriores,
 *  3. atualiza `mesAtual`.
 * Retorna null se não há nada a fazer.
 */
export function calcularViradaDeMes(db, mes = mesCorrente()) {
  if (db.mesAtual === mes) return null
  const caminhos = { mesAtual: mes }
  let qtd = 0
  let total = 0

  for (const [data, jogo] of Object.entries(db.jogos || {})) {
    if (data.slice(0, 7) >= mes) continue // jogo do mês atual (ou futuro): fica
    const valor = Number(jogo.valor) || 0
    for (const id of participantes(jogo)) {
      if (jogo.pagamentos?.[id]?.status === 'pago') continue
      caminhos[`devedores/${chaveDivida(id, data)}`] = { jogador: id, data, valor, status: 'devendo' }
      qtd++
      total += valor
    }
    caminhos[`jogos/${data}`] = null
  }
  return { caminhos, qtd, total }
}

/**
 * Mescla um jogador duplicado (deId) em outro (paraId): transfere pagamentos,
 * times e dívidas, e apaga o duplicado. Retorna o update atômico.
 */
export function calcularMesclagem(db, deId, paraId) {
  const c = {}
  for (const [data, jogo] of Object.entries(db.jogos || {})) {
    const base = `jogos/${data}`
    for (const t of ['A', 'B']) {
      const lista = Object.values(jogo.times?.[t] || {})
      if (lista.includes(deId)) {
        c[`${base}/times/${t}`] = [...new Set(lista.map((x) => (x === deId ? paraId : x)))]
      }
      if (jogo.goleiros?.[t] === deId) c[`${base}/goleiros/${t}`] = paraId
    }
    for (const [jid, p] of Object.entries(jogo.pagamentos || {})) {
      const novo = p.pagoPor === deId ? { ...p, pagoPor: paraId } : p
      if (jid === deId) {
        c[`${base}/pagamentos/${deId}`] = null
        const existente = jogo.pagamentos[paraId]
        // mantém o "melhor" registro: pago ganha de pendente
        if (!existente || (existente.status !== 'pago' && novo.status === 'pago')) {
          c[`${base}/pagamentos/${paraId}`] = novo
        }
      } else if (novo !== p) {
        c[`${base}/pagamentos/${jid}`] = novo
      }
    }
  }
  for (const [chave, d] of Object.entries(db.devedores || {})) {
    const novo = { ...d }
    if (novo.pagoPor === deId) novo.pagoPor = paraId
    if (d.jogador === deId) {
      novo.jogador = paraId
      c[`devedores/${chave}`] = null
      c[`devedores/${chaveDivida(paraId, d.data)}`] = novo
    } else if (novo.pagoPor !== d.pagoPor) {
      c[`devedores/${chave}`] = novo
    }
  }
  if (db.config?.adminJogadorId === deId) c['config/adminJogadorId'] = paraId
  c[`jogadores/${deId}`] = null
  return c
}

/** Copia texto para a área de transferência (com fallback para navegadores antigos). */
export async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto)
  } catch {
    const t = document.createElement('textarea')
    t.value = texto
    document.body.appendChild(t)
    t.select()
    document.execCommand('copy')
    t.remove()
  }
}

/* ---------- Pagamentos do ponto de vista do jogador ---------- */

/**
 * O que um jogador tem em aberto (ainda não registrou pagamento):
 *  - o jogo em foco (o dia do link), se ainda não registrou;
 *  - jogos do mês em que está num time e não registrou;
 *  - dívidas de meses anteriores com status "devendo".
 * Cada item: { uid, tipo: 'jogo' | 'divida', jogador, data, valor, chave? }
 */
export function emAberto(db, jogadorId, diaFoco) {
  const itens = []
  for (const [data, jogo] of Object.entries(db.jogos || {})) {
    if (jogo.pagamentos?.[jogadorId]) continue
    if (data === diaFoco || emTime(jogo, jogadorId)) {
      // foraDoTime: o admin já montou os times e a pessoa não está em nenhum
      const foraDoTime = temTimes(jogo) && !emTime(jogo, jogadorId)
      itens.push({ uid: `j:${data}:${jogadorId}`, tipo: 'jogo', jogador: jogadorId, data, valor: Number(jogo.valor) || 0, foraDoTime })
    }
  }
  for (const d of listaDividas(db, jogadorId)) {
    if (d.status === 'devendo') itens.push({ uid: `d:${d.chave}`, tipo: 'divida', ...d, valor: Number(d.valor) || 0 })
  }
  return itens.sort((a, b) => a.data.localeCompare(b.data))
}

/** Pagamentos que o jogador registrou e ainda esperam o admin. */
export function aguardando(db, jogadorId) {
  const itens = []
  for (const [data, jogo] of Object.entries(db.jogos || {})) {
    const p = jogo.pagamentos?.[jogadorId]
    if (p?.status === 'pendente') itens.push({ uid: `j:${data}`, tipo: 'jogo', data, valor: Number(jogo.valor) || 0, pagoPor: p.pagoPor })
  }
  for (const d of listaDividas(db, jogadorId)) {
    if (d.status === 'pendente') itens.push({ uid: `d:${d.chave}`, tipo: 'divida', ...d, valor: Number(d.valor) || 0 })
  }
  return itens.sort((a, b) => a.data.localeCompare(b.data))
}

/** Update atômico que registra os itens como pagos (pendentes) por `pagadorId`. */
export function caminhosPagamento(db, itens, pagadorId) {
  const em = Date.now()
  const c = {}
  for (const i of itens) {
    if (i.tipo === 'jogo') {
      c[`jogos/${i.data}/pagamentos/${i.jogador}`] = { pagoPor: pagadorId, status: 'pendente', em }
    } else {
      const d = db.devedores[i.chave]
      c[`devedores/${i.chave}`] = { jogador: d.jogador, data: d.data, valor: d.valor, status: 'pendente', pagoPor: pagadorId }
    }
  }
  return c
}

export const soma = (itens) => itens.reduce((s, i) => s + (Number(i.valor) || 0), 0)

/** Descrição curta de um item: 'Jogo de sex, 04/12' ou 'Pendência de nov · 20/11' */
export function rotuloItem(i) {
  if (i.tipo === 'jogo') return `Jogo de ${dataCurta(i.data)}`
  const mes = formatarMes(i.data.slice(0, 7)).slice(0, 3)
  return `Pendência de ${mes} · ${i.data.slice(8)}/${i.data.slice(5, 7)}`
}

/* ---------- Visual ---------- */

export function iniciais(nome = '?') {
  const p = nome.trim().split(/\s+/)
  return ((p[0]?.[0] || '?') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase()
}

/** Matiz estável (0-359) a partir do nome, para a cor do avatar. */
export function matiz(nome = '') {
  let h = 0
  for (const ch of nome) h = (h * 31 + ch.codePointAt(0)) % 360
  return h
}

/* ---------- Pix "copia e cola" (BR Code estático, padrão do Banco Central) ---------- */

const campoPix = (id, valor) => id + String(valor.length).padStart(2, '0') + valor

function crc16(texto) {
  let crc = 0xffff
  for (let i = 0; i < texto.length; i++) {
    crc ^= texto.charCodeAt(i) << 8
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

const somenteAscii = (s = '', max) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 ]/g, '').toUpperCase().trim().slice(0, max)

/** Ajusta a chave ao formato do Pix: CPF/CNPJ só números, celular com +55, e-mail minúsculo. */
export function normalizarChavePix(chave = '') {
  const k = chave.trim()
  if (k.includes('@')) return k.toLowerCase()
  if (/^\d{3}\.\d{3}\.\d{3}-\d{2}$/.test(k) || /^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/.test(k)) return k.replace(/\D/g, '')
  if (/^\+?[\d\s()-]+$/.test(k) && /[\s()-]|^\+/.test(k)) {
    const d = k.replace(/\D/g, '')
    return '+' + (d.startsWith('55') && d.length > 11 ? d : '55' + d)
  }
  return k
}

/** Código Pix copia e cola com valor. Precisa de chave, nome e cidade do recebedor. */
export function pixCopiaECola({ chave, nome, cidade, valor }) {
  const conta = campoPix('00', 'br.gov.bcb.pix') + campoPix('01', normalizarChavePix(chave))
  let p = campoPix('00', '01') + campoPix('26', conta) + campoPix('52', '0000') + campoPix('53', '986')
  if (valor > 0) p += campoPix('54', Number(valor).toFixed(2))
  p += campoPix('58', 'BR') + campoPix('59', somenteAscii(nome, 25) || 'RECEBEDOR')
  p += campoPix('60', somenteAscii(cidade, 15) || 'BRASIL') + campoPix('62', campoPix('05', '***'))
  p += '6304'
  return p + crc16(p)
}

export const temPixCompleto = (config) => Boolean(config?.chavePix && config?.nomePix && config?.cidadePix)
