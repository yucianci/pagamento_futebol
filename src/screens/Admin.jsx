import { useEffect, useRef, useState } from 'react'
import { Avatar, BotaoConfirmar, BotaoCopiar, BuscaJogadores, Status, Vazio } from '../components'
import { useVoltar } from '../useVoltar'
import { atualizar, criarJogador, entrarAdmin, ouvirAuth, sairAdmin, VAGAS_CADASTRO } from '../firebase'
import {
  brl,
  calcularMesclagem,
  calcularViradaDeMes,
  dataCurta,
  datasDosJogos,
  emTime,
  hoje,
  linkDoDia,
  listaCadastros,
  listaDividas,
  listaJogadores,
  mensagemWhatsApp,
  mesCorrente,
  nomeDe,
  participantes,
  resumoJogo,
  rotuloItem,
  soma,
  statusNoJogo,
  temTimes,
  timeA,
  timeB,
  valorParaCampo,
} from '../data'

const ABAS = [
  ['inicio', '🏠', 'Início'],
  ['jogos', '📅', 'Jogos'],
  ['galera', '👥', 'Galera'],
  ['ajustes', '⚙️', 'Ajustes'],
]

/** Aceita "15", "15,50", "15.50", "R$ 15,00" e "1.200,00". */
function lerValor(v) {
  let t = String(v).replace(/[^\d.,]/g, '')
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.')
  return Math.round(Number(t) * 100) / 100
}

export default function Admin({ db, aoVivo, avisar, setEu }) {
  const [usuario, setUsuario] = useState(undefined) // undefined = carregando
  const [aba, setAba] = useState('inicio')
  const [editando, setEditando] = useState(null) // data do jogo aberto na aba Jogos
  const virou = useRef(false)

  useEffect(() => ouvirAuth(setUsuario), [])

  /** Grava e mostra aviso de sucesso/erro. */
  async function salvar(caminhos, ok) {
    try {
      await atualizar(caminhos)
      if (ok) avisar(ok)
      return true
    } catch (e) {
      avisar('Erro: ' + e.message)
      return false
    }
  }

  // Virada de mês: roda uma vez quando o admin abre o site num mês novo.
  useEffect(() => {
    // só com dados ao vivo (nunca com a cópia salva no celular, que pode estar velha)
    if (!usuario || !aoVivo || virou.current) return
    const v = calcularViradaDeMes(db)
    if (!v) return
    virou.current = true
    atualizar(v.caminhos)
      .then(() =>
        avisar(v.qtd > 0 ? `Mês virou: ${v.qtd} pendências (${brl(v.total)}) foram para Devedores` : 'Novo mês iniciado.'),
      )
      .catch((e) => avisar('Erro na virada de mês: ' + e.message))
  }, [usuario, aoVivo, db, avisar])

  if (usuario === undefined) return <p className="centro muted">Carregando…</p>
  if (!usuario) return <Login avisar={avisar} />

  const adminId = db.config?.adminJogadorId
  if (!adminId || !db.jogadores?.[adminId]) {
    return <EscolherMeuJogador db={db} setEu={setEu} salvar={salvar} avisar={avisar} />
  }

  const pendentes = listaPendentes(db)
  const cadastros = listaCadastros(db).length
  const abrirJogo = (d) => {
    setEditando(d)
    setAba('jogos')
  }
  const props = { db, salvar, avisar }

  return (
    <>
      {aba === 'inicio' && <Inicio {...props} adminId={adminId} pendentes={pendentes} abrirJogo={abrirJogo} />}
      {aba === 'jogos' &&
        (editando && db.jogos?.[editando] ? (
          <EditarJogo {...props} data={editando} jogo={db.jogos[editando]} voltar={() => setEditando(null)} />
        ) : (
          <ListaJogos db={db} abrirJogo={abrirJogo} />
        ))}
      {aba === 'galera' && (
        <div className="tela">
          <Devedores {...props} />
          <Jogadores {...props} />
        </div>
      )}
      {aba === 'ajustes' && <Ajustes {...props} />}

      <nav className="tabbar">
        {ABAS.map(([id, icone, rotulo]) => (
          <button
            key={id}
            className={aba === id ? 'ativa' : ''}
            onClick={() => {
              setAba(id)
              if (id === 'jogos') setEditando(null)
            }}
          >
            <span className="tab-icone">
              {icone}
              {id === 'inicio' && pendentes.length + cadastros > 0 && (
                <span className="badge">{agruparPorJogador(pendentes).length + cadastros}</span>
              )}
            </span>
            {rotulo}
          </button>
        ))}
      </nav>
    </>
  )
}

function agruparPorJogador(itens) {
  const g = {}
  for (const i of itens) (g[i.jogador] ||= []).push(i)
  return Object.entries(g)
}

/** Tudo que aguarda confirmação: pagamentos de jogos do mês + dívidas antigas. */
function listaPendentes(db) {
  const itens = []
  for (const [data, jogo] of Object.entries(db.jogos || {})) {
    for (const [id, p] of Object.entries(jogo.pagamentos || {})) {
      if (p.status === 'pendente') {
        const foraDoTime = temTimes(jogo) && !emTime(jogo, id)
        itens.push({ uid: `j:${data}:${id}`, tipo: 'jogo', jogador: id, data, valor: jogo.valor, pagoPor: p.pagoPor, foraDoTime })
      }
    }
  }
  for (const d of listaDividas(db)) {
    if (d.status === 'pendente') itens.push({ uid: `d:${d.chave}`, tipo: 'divida', ...d })
  }
  return itens.sort((a, b) => a.data.localeCompare(b.data))
}

/* ------------------------------------------------------------------ */

function Login({ avisar }) {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function entrar(e) {
    e.preventDefault()
    setEnviando(true)
    try {
      await entrarAdmin(email, senha)
    } catch {
      avisar('E-mail ou senha inválidos.')
    }
    setEnviando(false)
  }

  return (
    <form className="boas-vindas" onSubmit={entrar}>
      <div className="cabeca">
        <div className="vazio-icone">🔐</div>
        <h1>Área do admin</h1>
      </div>
      <input type="email" placeholder="E-mail" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <input type="password" placeholder="Senha" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
      <button className="btn grande largo" disabled={enviando}>
        {enviando ? 'Entrando…' : 'Entrar'}
      </button>
    </form>
  )
}

function EscolherMeuJogador({ db, setEu, salvar, avisar }) {
  async function escolher(j) {
    if (await salvar({ 'config/adminJogadorId': j.id }, `Pronto, ${j.nome}!`)) setEu(j)
  }
  return (
    <div className="boas-vindas">
      <div className="cabeca">
        <div className="vazio-icone">🙋</div>
        <h1>Qual é o seu nome?</h1>
        <p className="muted">Você também joga: entra como pago em todo jogo que criar.</p>
      </div>
      <BuscaJogadores
        db={db}
        placeholder="Digite seu nome"
        onCriar={(nome) => criarJogador(nome).then(escolher, (e) => avisar('Erro: ' + e.message))}
        onEscolher={escolher}
      />
    </div>
  )
}

function Compartilhar({ data, valor }) {
  const texto = mensagemWhatsApp(data, valor)
  const podeCompartilhar = typeof navigator.share === 'function'
  return (
    <div className="dupla">
      <a className="btn whats" href={`https://wa.me/?text=${encodeURIComponent(texto)}`} target="_blank" rel="noreferrer">
        WhatsApp
      </a>
      {podeCompartilhar ? (
        // menu nativo do celular (Telegram, Instagram, SMS…)
        <button className="btn suave" onClick={() => navigator.share({ text: texto }).catch(() => {})}>
          Compartilhar
        </button>
      ) : (
        <BotaoCopiar texto={linkDoDia(data)} rotulo="Copiar link" className="btn suave" />
      )}
    </div>
  )
}

function Progresso({ jogo }) {
  const r = resumoJogo(jogo)
  const pct = r.pessoas ? Math.round((r.pagos / r.pessoas) * 100) : 0
  return (
    <div className="progresso">
      <div className="linha pequeno">
        <span>
          {r.pagos} de {r.pessoas} pagos
        </span>
        <span className="muted">{brl(r.recebido)} recebido</span>
      </div>
      <div className="barra">
        <i style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

/* ------------------------------ Início ------------------------------ */

function Inicio({ db, salvar, avisar, adminId, pendentes, abrirJogo }) {
  const [novo, setNovo] = useState(false)
  const ultimo = datasDosJogos(db)[0]
  const jogoHoje = db.jogos?.[hoje()] ? hoje() : null

  /** Confirma uma lista de itens: pagamento vira "pago"; dívida quitada sai da lista. */
  function confirmar(itens, msg) {
    const c = {}
    for (const i of itens) {
      if (i.tipo === 'jogo') c[`jogos/${i.data}/pagamentos/${i.jogador}/status`] = 'pago'
      else c[`devedores/${i.chave}`] = null
    }
    salvar(c, msg || `${nomeDe(db, itens[0].jogador)} confirmado ✓`)
  }

  /** Recusar: o pagamento some (o jogo volta a ficar em aberto para a pessoa). */
  const caminhosRecusa = (i) =>
    i.tipo === 'jogo'
      ? { [`jogos/${i.data}/pagamentos/${i.jogador}`]: null }
      : { [`devedores/${i.chave}`]: { jogador: i.jogador, data: i.data, valor: i.valor, status: 'devendo' } }

  function recusar(i) {
    salvar(caminhosRecusa(i), 'Pagamento recusado')
  }

  function recusarVarios(itens) {
    salvar(Object.assign({}, ...itens.map(caminhosRecusa)), `${nomeDe(db, itens[0].jogador)}: recusado`)
  }

  const confirmarTodos = () => confirmar(pendentes, `${pendentes.length} pagamentos confirmados ✓`)

  return (
    <div className="tela">
      <Cadastros db={db} salvar={salvar} />
      {jogoHoje && !novo ? (
        <section className="card">
          <span className="rotulo">Jogo de hoje</span>
          <div className="linha">
            <h2>{dataCurta(jogoHoje)}</h2>
            <span className="grana pequena">{brl(db.jogos[jogoHoje].valor)}</span>
          </div>
          <Progresso jogo={db.jogos[jogoHoje]} />
          <Compartilhar data={jogoHoje} valor={db.jogos[jogoHoje].valor} />
          <button className="atalho" onClick={() => abrirJogo(jogoHoje)}>
            <span>📝</span>
            <span className="cresce">Times e placar</span>
            {!temTimes(db.jogos[jogoHoje]) && <span className="alerta">definir</span>}
            <span className="seta">›</span>
          </button>
          <button className="link" onClick={() => setNovo(true)}>
            + Criar jogo em outra data
          </button>
        </section>
      ) : (
        <CriarJogo
          db={db}
          adminId={adminId}
          salvar={salvar}
          avisar={avisar}
          valorSugerido={db.jogos?.[ultimo]?.valor}
          onCriado={() => setNovo(false)}
          cancelar={jogoHoje ? () => setNovo(false) : null}
        />
      )}

      <section className="card">
        <div className="linha">
          <h3>Para confirmar</h3>
          {pendentes.length > 1 && (
            <BotaoConfirmar className="btn suave pequeno" confirmar="Confirmar todos?" onConfirmar={confirmarTodos}>
              Confirmar todos
            </BotaoConfirmar>
          )}
        </div>
        {pendentes.length === 0 ? (
          <p className="muted pequeno">Nada pendente 🎉</p>
        ) : (
          <ul className="lista">
            {agruparPorJogador(pendentes).map(([id, itens]) => (
              <li key={id}>
                <details className="sanfona">
                  <summary className="linha-item">
                    <Avatar id={id} nome={nomeDe(db, id)} />
                    <span className="cresce">
                      <b>{nomeDe(db, id)}</b>
                      <small className="muted bloco">
                        {brl(soma(itens))} · {itens.length > 1 ? `${itens.length} itens` : rotuloItem(itens[0])}
                      </small>
                      {itens.some((i) => i.foraDoTime) && <small className="fora bloco">⚠️ não está na lista do jogo</small>}
                    </span>
                    <BotaoConfirmar
                      className="redondo nao"
                      rotulo={`Recusar ${nomeDe(db, id)}`}
                      confirmar="Recusar?"
                      onConfirmar={() => recusarVarios(itens)}
                    >
                      ✕
                    </BotaoConfirmar>
                    <button
                      className="redondo sim"
                      aria-label="Confirmar"
                      onClick={(e) => {
                        e.preventDefault()
                        confirmar(itens)
                      }}
                    >
                      ✓
                    </button>
                  </summary>
                  <ul className="lista recuo">
                    {itens.map((i) => (
                      <li key={i.uid} className="linha-item">
                        <span className="cresce pequeno">
                          {rotuloItem(i)} · {brl(i.valor)}
                          {i.pagoPor !== i.jogador && <small className="muted bloco">pago por {nomeDe(db, i.pagoPor)}</small>}
                          {i.foraDoTime && <small className="fora bloco">⚠️ não está na lista desse jogo</small>}
                        </span>
                        <BotaoConfirmar className="btn perigo pequeno" confirmar="Recusar?" onConfirmar={() => recusar(i)}>
                          Recusar
                        </BotaoConfirmar>
                      </li>
                    ))}
                  </ul>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

/** Pedidos de cadastro: ninguém vê esses nomes até o admin aprovar. */
function Cadastros({ db, salvar }) {
  const lista = listaCadastros(db)
  if (!lista.length) return null
  const existentes = new Set(listaJogadores(db).map((j) => j.nome.trim().toLowerCase()))
  const aprovar = (c) => salvar({ [`jogadores/${c.id}`]: { nome: c.nome }, [`cadastros/${c.vaga}`]: null }, `${c.nome} aprovado ✓`)
  const recusar = (c) => salvar({ [`cadastros/${c.vaga}`]: null }, `Cadastro de ${c.nome} recusado`)
  return (
    <section className="card destaque-cadastro">
      <div className="linha">
        <h3>Novos cadastros</h3>
        <span className={lista.length >= VAGAS_CADASTRO ? 'selo alerta-selo' : 'selo'}>
          {lista.length}/{VAGAS_CADASTRO}
        </span>
      </div>
      <ul className="lista">
        {lista.map((c) => (
          <li key={c.vaga} className="linha-item">
            <Avatar nome={c.nome} />
            <span className="cresce">
              <b>{c.nome}</b>
              <small className="muted bloco">pediu {quando(c.em)}</small>
              {existentes.has(c.nome.trim().toLowerCase()) && <small className="fora bloco">⚠️ já existe alguém com esse nome</small>}
            </span>
            <BotaoConfirmar className="redondo nao" rotulo={`Recusar ${c.nome}`} confirmar="Recusar?" onConfirmar={() => recusar(c)}>
              ✕
            </BotaoConfirmar>
            <button className="redondo sim" aria-label={`Aprovar ${c.nome}`} onClick={() => aprovar(c)}>
              ✓
            </button>
          </li>
        ))}
      </ul>
      {lista.length >= VAGAS_CADASTRO && (
        <p className="fora">Vagas cheias: ninguém novo consegue se cadastrar até você aprovar ou recusar alguém.</p>
      )}
    </section>
  )
}

function quando(em) {
  const min = Math.round((Date.now() - em) / 60000)
  if (min < 1) return 'agora'
  if (min < 60) return `há ${min} min`
  const h = Math.round(min / 60)
  return h < 24 ? `há ${h} h` : `há ${Math.round(h / 24)} dia(s)`
}

function CriarJogo({ db, adminId, salvar, avisar, valorSugerido, onCriado, cancelar }) {
  const [data, setData] = useState(hoje())
  const [valor, setValor] = useState(valorParaCampo(valorSugerido))

  async function criar(e) {
    e.preventDefault()
    const v = lerValor(valor)
    if (!(v > 0)) return avisar('Informe o valor do jogo.')
    if (db.jogos?.[data]) return avisar('Já existe jogo nesse dia.')
    const ok = await salvar(
      {
        [`jogos/${data}/valor`]: v,
        // o admin sempre começa como pago
        [`jogos/${data}/pagamentos/${adminId}`]: { pagoPor: adminId, status: 'pago', em: Date.now() },
      },
      'Jogo criado! Agora é só mandar o link.',
    )
    if (ok) onCriado(data)
  }

  return (
    <form className="card" onSubmit={criar}>
      <h2>Novo jogo</h2>
      <div className="campos">
        <label>
          Data
          <input type="date" value={data} min={`${mesCorrente()}-01`} onChange={(e) => setData(e.target.value)} required />
        </label>
        <label>
          Valor por pessoa
          <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="Ex.: 15 ou 15,50" required />
        </label>
      </div>
      <button className="btn grande largo">Criar jogo</button>
      {cancelar && (
        <button type="button" className="link" onClick={cancelar}>
          Cancelar
        </button>
      )}
    </form>
  )
}

/* ------------------------------ Jogos ------------------------------ */

function ListaJogos({ db, abrirJogo }) {
  const datas = datasDosJogos(db)
  const resumos = datas.map((d) => resumoJogo(db.jogos[d]))

  return (
    <div className="tela">
      <div className="stats">
        <div className="stat">
          <span className="rotulo">Recebido no mês</span>
          <strong className="pago-txt">{brl(resumos.reduce((s, r) => s + r.recebido, 0))}</strong>
        </div>
        <div className="stat">
          <span className="rotulo">Em aberto</span>
          <strong className="devendo-txt">{brl(resumos.reduce((s, r) => s + r.pendente, 0))}</strong>
        </div>
      </div>

      {datas.length === 0 ? (
        <Vazio icone="📅" titulo="Nenhum jogo neste mês">Crie um jogo na aba Início.</Vazio>
      ) : (
        <ul className="lista cartoes">
          {datas.map((d) => (
            <li key={d}>
              <button className="card cartao-jogo" onClick={() => abrirJogo(d)}>
                <div className="linha">
                  <b>{dataCurta(d)}</b>
                  <span className="num">{brl(db.jogos[d].valor)}</span>
                </div>
                <Progresso jogo={db.jogos[d]} />
                {!temTimes(db.jogos[d]) && <span className="alerta">⚠️ Times não definidos</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function EditarJogo({ db, data, jogo, salvar, avisar, voltar }) {
  const [valor, setValor] = useState(valorParaCampo(jogo.valor))
  const [placarA, setPlacarA] = useState(jogo.placar?.A ?? '')
  const [placarB, setPlacarB] = useState(jogo.placar?.B ?? '')
  const base = `jogos/${data}`
  const A = timeA(jogo)
  const B = timeB(jogo)
  const pagaramNoDia = Object.keys(jogo.pagamentos || {})
  useVoltar(true, voltar) // botão voltar do celular volta para a lista

  function salvarDados() {
    const v = lerValor(valor)
    if (!(v > 0)) return avisar('Valor inválido.')
    const num = (x) => (x === '' ? null : Number(x))
    salvar(
      {
        [`${base}/valor`]: v,
        [`${base}/placar`]: placarA === '' && placarB === '' ? null : { A: num(placarA), B: num(placarB) },
      },
      'Salvo ✓',
    )
  }

  const colocar = (t, id) => salvar({ [`${base}/times/${t}`]: [...(t === 'A' ? A : B), id] })
  const tirar = (t, id) =>
    salvar({
      [`${base}/times/${t}`]: (t === 'A' ? A : B).filter((x) => x !== id),
      ...(jogo.goleiros?.[t] === id ? { [`${base}/goleiros/${t}`]: null } : {}),
    })
  // um goleiro por time: marcar outro troca; tocar de novo desmarca
  const alternarGoleiro = (t, id) =>
    salvar(
      { [`${base}/goleiros/${t}`]: jogo.goleiros?.[t] === id ? null : id },
      jogo.goleiros?.[t] === id ? `${nomeDe(db, id)} não é mais goleiro` : `🧤 ${nomeDe(db, id)} no gol do Time ${t}`,
    )

  async function cadastrar(nome) {
    try {
      const j = await criarJogador(nome)
      avisar(`${j.nome} cadastrado. Escolha o time.`)
    } catch (e) {
      avisar('Erro: ' + e.message)
    }
  }

  function marcarPago(id) {
    const p = jogo.pagamentos?.[id]
    salvar(
      { [`${base}/pagamentos/${id}`]: { pagoPor: p?.pagoPor || id, status: 'pago', em: p?.em || Date.now() } },
      `${nomeDe(db, id)} marcado como pago`,
    )
  }

  async function apagar() {
    if (await salvar({ [base]: null }, 'Jogo apagado')) voltar()
  }

  const placar = (v, set) => (
    <input
      className="placar-input"
      inputMode="numeric"
      value={v}
      placeholder="–"
      onChange={(e) => set(e.target.value.replace(/\D/g, '').slice(0, 2))}
    />
  )

  return (
    <div className="tela">
      <button className="voltar" onClick={voltar}>
        ‹ Jogos
      </button>
      <h1>{dataCurta(data)}</h1>
      <Compartilhar data={data} valor={jogo.valor} />

      <section className="card">
        <div className="placar-grande editavel">
          <div>
            <span>Time A</span>
            {placar(placarA, setPlacarA)}
          </div>
          <span className="x">×</span>
          <div>
            <span>Time B</span>
            {placar(placarB, setPlacarB)}
          </div>
        </div>
        <label>
          Valor por pessoa
          <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} />
        </label>
        <button className="btn largo" onClick={salvarDados}>
          Salvar placar e valor
        </button>
      </section>

      <section className="card">
        <h3>Times · só quem jogou</h3>
        <p className="muted pequeno">Toque na 🧤 para marcar o goleiro de cada time.</p>
        <div className="times editavel">
          {[
            ['A', A],
            ['B', B],
          ].map(([t, lista]) => (
            <div key={t}>
              <span className="rotulo">Time {t}</span>
              <div className="chips">
                {lista.map((id) => {
                  const gol = jogo.goleiros?.[t] === id
                  return (
                    <span key={id} className={gol ? 'chip duplo goleiro' : 'chip duplo'}>
                      <button
                        className="luva"
                        aria-pressed={gol}
                        aria-label={`${nomeDe(db, id)} é goleiro`}
                        onClick={() => alternarGoleiro(t, id)}
                      >
                        🧤
                      </button>
                      <span>{nomeDe(db, id)}</span>
                      <button className="tirar" onClick={() => tirar(t, id)} aria-label={`Tirar ${nomeDe(db, id)}`}>
                        ✕
                      </button>
                    </span>
                  )
                })}
                {lista.length === 0 && <span className="muted pequeno">ninguém</span>}
              </div>
            </div>
          ))}
        </div>
        <BuscaJogadores
          db={db}
          excluir={[...A, ...B]}
          primeiro={pagaramNoDia}
          limite={8}
          onCriar={cadastrar}
          placeholder="Adicionar jogador"
          detalhe={(j) => pagaramNoDia.includes(j.id) && <small className="muted bloco">registrou pagamento</small>}
          acao={(j) => (
            <span className="dupla-mini">
              <button className="btn suave pequeno" onClick={() => colocar('A', j.id)}>
                A
              </button>
              <button className="btn suave pequeno" onClick={() => colocar('B', j.id)}>
                B
              </button>
            </span>
          )}
        />
      </section>

      <section className="card">
        <h3>Pagamentos</h3>
        <ul className="lista">
          {participantes(jogo).map((id) => {
            const st = statusNoJogo(jogo, id)
            return (
              <li key={id} className="linha-item">
                <Avatar id={id} nome={nomeDe(db, id)} pequeno />
                <span className="cresce">
                  {nomeDe(db, id)}
                  <span className="bloco">
                    <Status status={st} />
                  </span>
                </span>
                {st !== 'pago' && (
                  <button className="btn suave pequeno" onClick={() => marcarPago(id)}>
                    Marcar pago
                  </button>
                )}
                {jogo.pagamentos?.[id] && (
                  <BotaoConfirmar
                    className="btn perigo pequeno"
                    confirmar="Remover?"
                    onConfirmar={() => salvar({ [`${base}/pagamentos/${id}`]: null }, 'Pagamento removido')}
                  >
                    ✕
                  </BotaoConfirmar>
                )}
              </li>
            )
          })}
        </ul>
      </section>

      <BotaoConfirmar className="btn perigo largo" confirmar="Toque de novo para apagar" onConfirmar={apagar}>
        Apagar jogo
      </BotaoConfirmar>
    </div>
  )
}

/* ------------------------------ Galera ------------------------------ */

function Devedores({ db, salvar }) {
  const todas = listaDividas(db)
  const porJogador = {}
  for (const d of todas) (porJogador[d.jogador] ||= []).push(d)
  const grupos = Object.entries(porJogador).sort((a, b) => nomeDe(db, a[0]).localeCompare(nomeDe(db, b[0])))
  const total = todas.reduce((s, d) => s + Number(d.valor), 0)

  return (
    <section className="card">
      <div className="linha">
        <h3>Devedores</h3>
        {total > 0 && <span className="num devendo">{brl(total)}</span>}
      </div>
      {grupos.length === 0 && <p className="muted pequeno">Ninguém devendo 🎉</p>}
      <ul className="lista">
        {grupos.map(([id, dividas]) => (
          <li key={id}>
            <details className="sanfona">
              <summary className="linha-item">
                <Avatar id={id} nome={nomeDe(db, id)} />
                <span className="cresce">
                  {nomeDe(db, id)}
                  <small className="muted bloco">
                    {dividas.length} {dividas.length > 1 ? 'pendências' : 'pendência'}
                  </small>
                </span>
                <span className="num devendo">{brl(dividas.reduce((s, d) => s + Number(d.valor), 0))}</span>
              </summary>
              <ul className="lista recuo">
                {dividas.map((d) => (
                  <li key={d.chave} className="linha-item">
                    <span className="cresce">
                      {dataCurta(d.data)} · {brl(d.valor)} <Status status={d.status} ponto />
                    </span>
                    <BotaoConfirmar
                      className="btn suave pequeno"
                      confirmar="Quitar?"
                      onConfirmar={() => salvar({ [`devedores/${d.chave}`]: null }, 'Dívida quitada ✓')}
                    >
                      Quitar
                    </BotaoConfirmar>
                  </li>
                ))}
              </ul>
            </details>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Jogadores({ db, salvar, avisar }) {
  const [editando, setEditando] = useState(null) // { id, nome }
  const [lote, setLote] = useState(null) // texto do "adicionar vários" (null = fechado)
  const [mesclando, setMesclando] = useState(null) // jogador a remover que tem registros
  const [destino, setDestino] = useState('')
  const jogadores = listaJogadores(db)

  function salvarNome() {
    const nome = editando.nome.trim().slice(0, 30)
    if (nome) salvar({ [`jogadores/${editando.id}/nome`]: nome }, 'Nome atualizado')
    setEditando(null)
  }

  function remover(j) {
    const temRegistros = Object.keys(calcularMesclagem(db, j.id, '__ninguem__')).length > 1
    if (temRegistros) {
      setMesclando(j)
      setDestino('')
    } else {
      salvar({ [`jogadores/${j.id}`]: null }, 'Jogador removido')
    }
  }

  function mesclar() {
    if (!destino) return avisar('Escolha o nome que fica.')
    salvar(calcularMesclagem(db, mesclando.id, destino), `${mesclando.nome} juntado com ${nomeDe(db, destino)}`)
    setMesclando(null)
  }

  /** Cadastra vários nomes de uma vez (um por linha), ignorando os que já existem. */
  async function adicionarVarios() {
    const existentes = new Set(jogadores.map((j) => j.nome.toLowerCase()))
    const nomes = [...new Set(lote.split(/[\n,;]+/).map((n) => n.trim().slice(0, 30)).filter(Boolean))].filter(
      (n) => !existentes.has(n.toLowerCase()),
    )
    if (!nomes.length) return avisar('Nenhum nome novo.')
    const c = {}
    for (const nome of nomes) c[`jogadores/${crypto.randomUUID().slice(0, 8)}`] = { nome }
    if (await salvar(c, `${nomes.length} jogador${nomes.length > 1 ? 'es' : ''} cadastrado${nomes.length > 1 ? 's' : ''} ✓`)) setLote(null)
  }

  return (
    <section className="card">
      <div className="linha">
        <h3>Jogadores · {jogadores.length}</h3>
        {lote === null && (
          <button className="btn suave pequeno" onClick={() => setLote('')}>
            + Adicionar vários
          </button>
        )}
      </div>
      {lote !== null && (
        <div className="aviso-bloco neutro">
          <p>Cole ou digite os nomes, um por linha. Assim a galera só toca no nome na primeira vez, sem digitar.</p>
          <textarea rows={6} value={lote} onChange={(e) => setLote(e.target.value)} placeholder={'João\nMaria\nPedro'} autoFocus />
          <div className="dupla">
            <button className="btn suave" onClick={() => setLote(null)}>
              Cancelar
            </button>
            <button className="btn" onClick={adicionarVarios}>
              Cadastrar
            </button>
          </div>
        </div>
      )}
      {mesclando && (
        <div className="aviso-bloco">
          <p>
            <b>{mesclando.nome}</b> tem pagamentos ou dívidas. É um nome repetido? Escolha o nome que fica, e tudo passa para ele:
          </p>
          <select value={destino} onChange={(e) => setDestino(e.target.value)}>
            <option value="">Escolha…</option>
            {jogadores
              .filter((j) => j.id !== mesclando.id)
              .map((j) => (
                <option key={j.id} value={j.id}>
                  {j.nome}
                </option>
              ))}
          </select>
          <div className="dupla">
            <button className="btn suave" onClick={() => setMesclando(null)}>
              Cancelar
            </button>
            <button className="btn perigo" onClick={mesclar}>
              Juntar e remover
            </button>
          </div>
        </div>
      )}
      <ul className="lista">
        {jogadores.map((j) => (
          <li key={j.id} className="linha-item">
            <Avatar id={j.id} nome={j.nome} pequeno />
            {editando?.id === j.id ? (
              <>
                <input
                  className="cresce"
                  value={editando.nome}
                  autoFocus
                  maxLength={30}
                  onChange={(e) => setEditando({ ...editando, nome: e.target.value })}
                  onKeyDown={(e) => e.key === 'Enter' && salvarNome()}
                />
                <button className="redondo sim" onClick={salvarNome} aria-label="Salvar">
                  ✓
                </button>
              </>
            ) : (
              <>
                <span className="cresce">{j.nome}</span>
                <button className="btn suave pequeno" onClick={() => setEditando({ id: j.id, nome: j.nome })}>
                  Editar
                </button>
                <BotaoConfirmar className="btn perigo pequeno" confirmar="Remover?" onConfirmar={() => remover(j)}>
                  ✕
                </BotaoConfirmar>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

/* ------------------------------ Ajustes ------------------------------ */

function Ajustes({ db, salvar }) {
  const [pix, setPix] = useState(db.config?.chavePix || '')
  const [nome, setNome] = useState(db.config?.nomePix || '')
  const [cidade, setCidade] = useState(db.config?.cidadePix || '')

  function salvarPix() {
    salvar(
      { 'config/chavePix': pix.trim(), 'config/nomePix': nome.trim(), 'config/cidadePix': cidade.trim() },
      'Pix salvo ✓',
    )
  }

  return (
    <div className="tela">
      <section className="card">
        <h3>Pix</h3>
        <label>
          Chave Pix
          <input value={pix} onChange={(e) => setPix(e.target.value)} placeholder="CPF, e-mail, celular ou aleatória" />
        </label>
        <div className="campos">
          <label>
            Seu nome
            <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Como no banco" maxLength={25} />
          </label>
          <label>
            Cidade
            <input value={cidade} onChange={(e) => setCidade(e.target.value)} placeholder="Ex.: São Paulo" maxLength={15} />
          </label>
        </div>
        <p className="muted pequeno">
          Com nome e cidade preenchidos, a galera recebe um <b>Pix copia e cola com o valor certo</b>, sem precisar digitar nada.
          Celular no formato (11) 99999-9999.
        </p>
        <button className="btn largo" onClick={salvarPix}>
          Salvar
        </button>
      </section>

      <section className="card">
        <div className="linha-item">
          <Avatar id={db.config?.adminJogadorId} nome={nomeDe(db, db.config?.adminJogadorId)} />
          <span className="cresce">
            {nomeDe(db, db.config?.adminJogadorId)}
            <small className="muted bloco">Seu nome de jogador</small>
          </span>
          <button className="btn suave pequeno" onClick={() => salvar({ 'config/adminJogadorId': null })}>
            Trocar
          </button>
        </div>
      </section>

      <div className="atalhos">
        <a className="atalho" href="#/">
          <span>👀</span>
          <span className="cresce">Ver o site como jogador</span>
          <span className="seta">›</span>
        </a>
        <button className="atalho" onClick={sairAdmin}>
          <span>🚪</span>
          <span className="cresce">Sair do admin</span>
          <span className="seta">›</span>
        </button>
      </div>
    </div>
  )
}
