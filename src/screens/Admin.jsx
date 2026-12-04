import { useEffect, useRef, useState } from 'react'
import { BuscaJogadores, Tag } from '../components'
import { atualizar, criarJogador, entrarAdmin, ouvirAuth, sairAdmin } from '../firebase'
import {
  brl,
  calcularMesclagem,
  calcularViradaDeMes,
  copiar,
  datasDosJogos,
  formatarData,
  hoje,
  linkDoDia,
  listaDividas,
  listaJogadores,
  mensagemWhatsApp,
  mesCorrente,
  nomeDe,
  participantes,
  resumoJogo,
  statusNoJogo,
  temTimes,
  timeA,
  timeB,
  valorParaCampo,
} from '../data'

export default function Admin({ db, avisar, setEu }) {
  const [usuario, setUsuario] = useState(undefined) // undefined = carregando
  const virou = useRef(false)

  useEffect(() => ouvirAuth(setUsuario), [])

  /** Helper: grava e mostra aviso de sucesso/erro. */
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
    if (!usuario || virou.current) return
    const v = calcularViradaDeMes(db)
    if (!v) return
    virou.current = true
    atualizar(v.caminhos)
      .then(() =>
        avisar(
          v.qtd > 0
            ? `Mês virou: ${v.qtd} pendências (${brl(v.total)}) movidas para devedores`
            : 'Novo mês iniciado.',
        ),
      )
      .catch((e) => avisar('Erro na virada de mês: ' + e.message))
  }, [usuario, db, avisar])

  if (usuario === undefined) return <p className="centro muted">Carregando…</p>
  if (!usuario) return <Login avisar={avisar} />

  const adminId = db.config?.adminJogadorId
  if (!adminId || !db.jogadores?.[adminId]) {
    return <EscolherMeuJogador db={db} setEu={setEu} salvar={salvar} avisar={avisar} />
  }

  return (
    <>
      <CriarJogo db={db} adminId={adminId} salvar={salvar} avisar={avisar} />
      <Pendentes db={db} salvar={salvar} />
      <JogosDoMes db={db} salvar={salvar} avisar={avisar} />
      <Devedores db={db} salvar={salvar} />
      <Jogadores db={db} salvar={salvar} avisar={avisar} />
      <Configuracoes db={db} salvar={salvar} />
      <p className="centro">
        <a href="#/">Ir para o site</a> ·{' '}
        <button className="link" onClick={sairAdmin}>
          Sair do admin
        </button>
      </p>
    </>
  )
}

function Login({ avisar }) {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')

  async function entrar(e) {
    e.preventDefault()
    try {
      await entrarAdmin(email, senha)
    } catch {
      avisar('E-mail ou senha inválidos.')
    }
  }

  return (
    <form className="card" onSubmit={entrar}>
      <h2>Área do admin</h2>
      <input type="email" placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <input type="password" placeholder="Senha" value={senha} onChange={(e) => setSenha(e.target.value)} required />
      <button className="btn grande">Entrar</button>
    </form>
  )
}

function EscolherMeuJogador({ db, setEu, salvar, avisar }) {
  async function escolher(j) {
    if (await salvar({ 'config/adminJogadorId': j.id }, `Pronto, ${j.nome}!`)) setEu(j)
  }
  return (
    <div className="card">
      <h2>Quem é você na lista?</h2>
      <p className="muted">Você joga também: escolha ou cadastre seu nome. Você entra como pago em todo jogo criado.</p>
      <BuscaJogadores
        db={db}
        onCriar={(nome) => criarJogador(nome).then(escolher, (e) => avisar('Erro: ' + e.message))}
        acao={(j) => (
          <button className="item" onClick={() => escolher(j)}>
            {j.nome}
          </button>
        )}
      />
    </div>
  )
}

function LinkDoDia({ data, valor, avisar }) {
  return (
    <div className="acoes">
      <button className="btn pequeno" onClick={() => copiar(linkDoDia(data)).then(() => avisar('Link copiado!'))}>
        Copiar link
      </button>
      <a
        className="btn pequeno whats"
        href={`https://wa.me/?text=${encodeURIComponent(mensagemWhatsApp(data, valor))}`}
        target="_blank"
        rel="noreferrer"
      >
        Enviar no WhatsApp
      </a>
    </div>
  )
}

function CriarJogo({ db, adminId, salvar, avisar }) {
  const ultimo = db.jogos?.[datasDosJogos(db)[0]]
  const [data, setData] = useState(hoje())
  const [valor, setValor] = useState(valorParaCampo(ultimo?.valor))
  const [criado, setCriado] = useState(null)

  async function criar(e) {
    e.preventDefault()
    const v = Number(String(valor).replace(',', '.'))
    if (!(v > 0)) return avisar('Informe o valor do jogo.')
    if (db.jogos?.[data]) return avisar('Já existe jogo nesse dia.')
    const ok = await salvar(
      {
        [`jogos/${data}/valor`]: v,
        // o admin sempre começa como pago
        [`jogos/${data}/pagamentos/${adminId}`]: { pagoPor: adminId, status: 'pago', em: Date.now() },
      },
      'Jogo criado!',
    )
    if (ok) setCriado({ data, valor: v })
  }

  return (
    <form className="card destaque" onSubmit={criar}>
      <h2>Criar jogo / gerar link</h2>
      <div className="campos">
        <label>
          Data
          <input type="date" value={data} min={`${mesCorrente()}-01`} onChange={(e) => setData(e.target.value)} required />
        </label>
        <label>
          Valor (R$)
          <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" required />
        </label>
      </div>
      <button className="btn grande">Criar jogo</button>
      {criado && db.jogos?.[criado.data] && (
        <div className="sub">
          <p>
            Link de {formatarData(criado.data)}: <small className="muted">{linkDoDia(criado.data)}</small>
          </p>
          <LinkDoDia data={criado.data} valor={criado.valor} avisar={avisar} />
        </div>
      )}
    </form>
  )
}

/** Tudo que está aguardando minha confirmação: jogos do mês + dívidas antigas. */
function Pendentes({ db, salvar }) {
  const itens = []
  for (const [data, jogo] of Object.entries(db.jogos || {})) {
    for (const [id, p] of Object.entries(jogo.pagamentos || {})) {
      if (p.status === 'pendente') itens.push({ tipo: 'jogo', jogador: id, data, valor: jogo.valor, pagoPor: p.pagoPor })
    }
  }
  for (const d of listaDividas(db)) {
    if (d.status === 'pendente') itens.push({ tipo: 'divida', ...d })
  }
  itens.sort((a, b) => a.data.localeCompare(b.data))

  function confirmar(i) {
    salvar(
      i.tipo === 'jogo'
        ? { [`jogos/${i.data}/pagamentos/${i.jogador}/status`]: 'pago' }
        : { [`devedores/${i.chave}`]: null }, // dívida quitada sai da lista
      `${nomeDe(db, i.jogador)}: pagamento confirmado`,
    )
  }

  function recusar(i) {
    if (!confirm(`Recusar o pagamento de ${nomeDe(db, i.jogador)} (${formatarData(i.data)})?`)) return
    salvar(
      i.tipo === 'jogo'
        ? { [`jogos/${i.data}/pagamentos/${i.jogador}`]: null }
        : { [`devedores/${i.chave}`]: { jogador: i.jogador, data: i.data, valor: i.valor, status: 'devendo' } },
      'Pagamento recusado',
    )
  }

  return (
    <section className="card">
      <h2>Confirmar pagamentos ({itens.length})</h2>
      <ul className="lista">
        {itens.map((i) => (
          <li key={`${i.tipo}-${i.jogador}-${i.data}`} className="item">
            <div className="linha">
              <span>
                <b>{nomeDe(db, i.jogador)}</b> · {formatarData(i.data)} · {brl(i.valor)}
                {i.tipo === 'divida' && <small className="tag devendo">dívida</small>}
              </span>
            </div>
            {i.pagoPor !== i.jogador && <small className="muted">pago por {nomeDe(db, i.pagoPor)}</small>}
            <div className="acoes">
              <button className="btn pequeno" onClick={() => confirmar(i)}>
                Confirmar
              </button>
              <button className="btn pequeno perigo" onClick={() => recusar(i)}>
                Recusar
              </button>
            </div>
          </li>
        ))}
        {itens.length === 0 && <li className="muted">Nada pendente. 🎉</li>}
      </ul>
    </section>
  )
}

function JogosDoMes({ db, salvar, avisar }) {
  const [aberto, setAberto] = useState(null)
  const datas = datasDosJogos(db)
  const resumos = datas.map((d) => resumoJogo(db.jogos[d]))
  const recebido = resumos.reduce((s, r) => s + r.recebido, 0)
  const pendente = resumos.reduce((s, r) => s + r.pendente, 0)

  return (
    <section className="card">
      <h2>Jogos do mês</h2>
      <p className="muted">
        Recebido: <b>{brl(recebido)}</b> · Pendente: <b>{brl(pendente)}</b>
      </p>
      <ul className="lista">
        {datas.map((d, i) => {
          const jogo = db.jogos[d]
          const r = resumos[i]
          return (
            <li key={d} className="item">
              <div className="linha">
                <b>
                  {formatarData(d)} · {brl(jogo.valor)}
                </b>
                <button className="btn pequeno secundario" onClick={() => setAberto(aberto === d ? null : d)}>
                  {aberto === d ? 'Fechar' : 'Editar'}
                </button>
              </div>
              <small className="muted">
                {r.pagos}/{r.pessoas} pagos · recebido {brl(r.recebido)} · pendente {brl(r.pendente)}
              </small>
              {!temTimes(jogo) && <small className="alerta">⚠️ Times não definidos</small>}
              {aberto === d ? (
                <EditarJogo db={db} data={d} jogo={jogo} salvar={salvar} avisar={avisar} fechar={() => setAberto(null)} />
              ) : (
                <LinkDoDia data={d} valor={jogo.valor} avisar={avisar} />
              )}
            </li>
          )
        })}
        {datas.length === 0 && <li className="muted">Nenhum jogo neste mês.</li>}
      </ul>
    </section>
  )
}

function EditarJogo({ db, data, jogo, salvar, avisar, fechar }) {
  const [valor, setValor] = useState(valorParaCampo(jogo.valor))
  const [placarA, setPlacarA] = useState(jogo.placar?.A ?? '')
  const [placarB, setPlacarB] = useState(jogo.placar?.B ?? '')
  const base = `jogos/${data}`
  const A = timeA(jogo)
  const B = timeB(jogo)
  const pagaramNoDia = Object.keys(jogo.pagamentos || {})

  function salvarDados() {
    const v = Number(String(valor).replace(',', '.'))
    if (!(v > 0)) return avisar('Valor inválido.')
    const num = (x) => (x === '' ? null : Number(x))
    salvar(
      { [`${base}/valor`]: v, [`${base}/placar`]: placarA === '' && placarB === '' ? null : { A: num(placarA), B: num(placarB) } },
      'Jogo atualizado',
    )
  }

  const colocar = (t, id) => salvar({ [`${base}/times/${t}`]: [...(t === 'A' ? A : B), id] })
  const tirar = (t, id) => salvar({ [`${base}/times/${t}`]: (t === 'A' ? A : B).filter((x) => x !== id) })

  async function cadastrarNoTime(nome) {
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

  function apagar() {
    if (confirm(`Apagar o jogo de ${formatarData(data)} e todos os pagamentos dele?`)) {
      salvar({ [base]: null }, 'Jogo apagado')
      fechar()
    }
  }

  return (
    <div className="sub">
      <div className="campos">
        <label>
          Valor
          <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} />
        </label>
        <label>
          Placar A
          <input inputMode="numeric" value={placarA} onChange={(e) => setPlacarA(e.target.value.replace(/\D/g, ''))} />
        </label>
        <label>
          Placar B
          <input inputMode="numeric" value={placarB} onChange={(e) => setPlacarB(e.target.value.replace(/\D/g, ''))} />
        </label>
      </div>
      <button className="btn" onClick={salvarDados}>
        Salvar valor e placar
      </button>

      <h4>Times (só quem jogou)</h4>
      <div className="times">
        {[
          ['A', A],
          ['B', B],
        ].map(([t, lista]) => (
          <div key={t} className="time">
            <div className="placar">Time {t}</div>
            <ul>
              {lista.map((id) => (
                <li key={id}>
                  {nomeDe(db, id)}{' '}
                  <button className="link" onClick={() => tirar(t, id)} aria-label="Tirar do time">
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <BuscaJogadores
        db={db}
        excluir={[...A, ...B]}
        primeiro={pagaramNoDia}
        onCriar={cadastrarNoTime}
        placeholder="Adicionar jogador ao time…"
        acao={(j) => (
          <div className="item linha">
            <span>
              {j.nome} {pagaramNoDia.includes(j.id) && <small className="muted">· registrou pagamento</small>}
            </span>
            <span className="acoes">
              <button className="btn pequeno" onClick={() => colocar('A', j.id)}>
                A
              </button>
              <button className="btn pequeno" onClick={() => colocar('B', j.id)}>
                B
              </button>
            </span>
          </div>
        )}
      />

      <h4>Pagamentos</h4>
      <ul className="lista">
        {participantes(jogo).map((id) => {
          const st = statusNoJogo(jogo, id)
          return (
            <li key={id} className="item linha">
              <span>
                {nomeDe(db, id)} <Tag status={st} />
              </span>
              <span className="acoes">
                {st !== 'pago' && (
                  <button className="btn pequeno" onClick={() => marcarPago(id)}>
                    Marcar pago
                  </button>
                )}
                {jogo.pagamentos?.[id] && (
                  <button
                    className="btn pequeno perigo"
                    onClick={() => salvar({ [`${base}/pagamentos/${id}`]: null }, 'Pagamento removido')}
                  >
                    Remover
                  </button>
                )}
              </span>
            </li>
          )
        })}
      </ul>

      <button className="btn perigo" onClick={apagar}>
        Apagar jogo
      </button>
    </div>
  )
}

function Devedores({ db, salvar }) {
  const porJogador = {}
  for (const d of listaDividas(db)) (porJogador[d.jogador] ||= []).push(d)
  const grupos = Object.entries(porJogador).sort((a, b) => nomeDe(db, a[0]).localeCompare(nomeDe(db, b[0])))
  const total = listaDividas(db).reduce((s, d) => s + Number(d.valor), 0)

  function quitar(d) {
    if (confirm(`Quitar a dívida de ${nomeDe(db, d.jogador)} (${formatarData(d.data)}, ${brl(d.valor)})?`)) {
      salvar({ [`devedores/${d.chave}`]: null }, 'Dívida quitada')
    }
  }

  return (
    <section className="card">
      <div className="linha">
        <h2>Devedores</h2>
        {total > 0 && <span className="valor devendo">{brl(total)}</span>}
      </div>
      {grupos.length === 0 && <p className="muted">Ninguém devendo.</p>}
      {grupos.map(([id, dividas]) => (
        <details key={id} className="item">
          <summary className="linha">
            <b>{nomeDe(db, id)}</b>
            <span>{brl(dividas.reduce((s, d) => s + Number(d.valor), 0))}</span>
          </summary>
          <ul className="lista">
            {dividas.map((d) => (
              <li key={d.chave} className="linha">
                <span>
                  {formatarData(d.data)} · {brl(d.valor)} <Tag status={d.status} />
                </span>
                <button className="btn pequeno" onClick={() => quitar(d)}>
                  Quitar
                </button>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </section>
  )
}

function Jogadores({ db, salvar, avisar }) {
  const [removendo, setRemovendo] = useState(null)
  const [destino, setDestino] = useState('')
  const jogadores = listaJogadores(db)

  function renomear(j) {
    const nome = prompt('Novo nome:', j.nome)?.trim().slice(0, 30)
    if (nome && nome !== j.nome) salvar({ [`jogadores/${j.id}/nome`]: nome }, 'Nome atualizado')
  }

  function remover(j) {
    const c = calcularMesclagem(db, j.id, '__ninguem__')
    const temRegistros = Object.keys(c).length > 1
    if (!temRegistros) {
      if (confirm(`Remover ${j.nome}?`)) salvar({ [`jogadores/${j.id}`]: null }, 'Jogador removido')
    } else {
      setRemovendo(j)
      setDestino('')
    }
  }

  function mesclar() {
    if (!destino) return avisar('Escolha para quem transferir.')
    salvar(calcularMesclagem(db, removendo.id, destino), `${removendo.nome} mesclado em ${nomeDe(db, destino)}`)
    setRemovendo(null)
  }

  return (
    <details className="card">
      <summary>
        <h2>Jogadores ({jogadores.length})</h2>
      </summary>
      {removendo && (
        <div className="sub">
          <p>
            <b>{removendo.nome}</b> tem pagamentos/dívidas/times. Transferir tudo para (duplicado):
          </p>
          <select value={destino} onChange={(e) => setDestino(e.target.value)}>
            <option value="">Escolha…</option>
            {jogadores
              .filter((j) => j.id !== removendo.id)
              .map((j) => (
                <option key={j.id} value={j.id}>
                  {j.nome}
                </option>
              ))}
          </select>
          <div className="acoes">
            <button className="btn pequeno perigo" onClick={mesclar}>
              Mesclar e remover
            </button>
            <button className="btn pequeno secundario" onClick={() => setRemovendo(null)}>
              Cancelar
            </button>
          </div>
        </div>
      )}
      <ul className="lista">
        {jogadores.map((j) => (
          <li key={j.id} className="item linha">
            <span>{j.nome}</span>
            <span className="acoes">
              <button className="btn pequeno secundario" onClick={() => renomear(j)}>
                Renomear
              </button>
              <button className="btn pequeno perigo" onClick={() => remover(j)}>
                Remover
              </button>
            </span>
          </li>
        ))}
      </ul>
    </details>
  )
}

function Configuracoes({ db, salvar }) {
  const [pix, setPix] = useState(db.config?.chavePix || '')
  return (
    <details className="card">
      <summary>
        <h2>Configurações</h2>
      </summary>
      <label>
        Chave PIX
        <input value={pix} onChange={(e) => setPix(e.target.value)} placeholder="CPF, e-mail, celular ou aleatória" />
      </label>
      <button className="btn" onClick={() => salvar({ 'config/chavePix': pix.trim() }, 'Chave PIX salva')}>
        Salvar
      </button>
      <p className="muted pequeno">
        Seu jogador: <b>{nomeDe(db, db.config?.adminJogadorId)}</b>{' '}
        <button className="link" onClick={() => salvar({ 'config/adminJogadorId': null })}>
          trocar
        </button>
      </p>
    </details>
  )
}
