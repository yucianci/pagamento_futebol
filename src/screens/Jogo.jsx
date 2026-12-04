import { useState } from 'react'
import { BuscaJogadores, Tag } from '../components'
import { atualizar, criarJogador } from '../firebase'
import {
  brl,
  copiar,
  datasDosJogos,
  emTime,
  formatarData,
  formatarMes,
  ICONES,
  listaDividas,
  nomeDe,
  statusNoJogo,
  timeA,
  timeB,
} from '../data'

export default function Jogo({ db, eu, dia, avisar, trocarEu }) {
  const datas = datasDosJogos(db)
  const diaSel = dia || datas[0]
  const jogo = diaSel ? db.jogos?.[diaSel] : null

  async function salvar(caminhos, ok) {
    try {
      await atualizar(caminhos)
      avisar(ok)
    } catch (e) {
      avisar('Não foi possível salvar: ' + e.message)
    }
  }

  /** Registra pagamento pendente para cada id, pago por mim. */
  function pagar(ids) {
    const em = Date.now()
    const c = {}
    for (const id of ids) c[`jogos/${diaSel}/pagamentos/${id}`] = { pagoPor: eu.id, status: 'pendente', em }
    return salvar(c, 'Pagamento registrado! Aguardando confirmação.')
  }

  return (
    <>
      {datas.length > 0 && (
        <nav className="dias" aria-label="Dias de jogo">
          {datas.map((d) => (
            <a key={d} href={`#/dia/${d}`} className={d === diaSel ? 'dia ativo' : 'dia'}>
              {formatarData(d)} {ICONES[statusNoJogo(db.jogos[d], eu.id)] || ''}
            </a>
          ))}
        </nav>
      )}

      {datas.length === 0 && (
        <div className="card">
          <p className="centro muted">Nenhum jogo cadastrado ainda.</p>
        </div>
      )}

      {diaSel && !jogo && (
        <div className="card">
          <p className="centro">Nenhum jogo em {formatarData(diaSel)}.</p>
          {datas.length > 0 && <p className="centro muted">Escolha um dos dias acima.</p>}
        </div>
      )}

      {jogo && <CardJogo db={db} eu={eu} data={diaSel} jogo={jogo} pagar={pagar} avisar={avisar} />}

      <Pendencias db={db} eu={eu} salvar={salvar} />

      <p className="centro muted pequeno">
        Você é <b>{eu.nome}</b> ·{' '}
        <button className="link" onClick={trocarEu}>
          Não sou eu
        </button>
      </p>
    </>
  )
}

function CardJogo({ db, eu, data, jogo, pagar, avisar }) {
  const [paraOutros, setParaOutros] = useState(false)
  const [selecionados, setSelecionados] = useState([])
  const chavePix = db.config?.chavePix
  const meuStatus = jogo.pagamentos?.[eu.id]?.status
  const pagamentos = Object.entries(jogo.pagamentos || {}).sort((a, b) => a[1].em - b[1].em)
  const jaRegistrados = Object.keys(jogo.pagamentos || {})

  function pagarEu() {
    if (confirm(`Confirmar que você pagou ${brl(jogo.valor)} do jogo de ${formatarData(data)}?`)) pagar([eu.id])
  }

  async function pagarOutros() {
    const nomes = selecionados.map((id) => nomeDe(db, id)).join(', ')
    if (!confirm(`Confirmar pagamento de ${brl(jogo.valor * selecionados.length)} para: ${nomes}?`)) return
    await pagar(selecionados)
    setSelecionados([])
    setParaOutros(false)
  }

  const alternar = (id) =>
    setSelecionados((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))

  async function cadastrarOutro(nome) {
    try {
      const j = await criarJogador(nome)
      setSelecionados((s) => [...s, j.id])
    } catch (e) {
      avisar('Erro ao cadastrar: ' + e.message)
    }
  }

  return (
    <>
      <section className="card">
        <div className="linha">
          <h2>Jogo {formatarData(data)}</h2>
          <span className="valor">{brl(jogo.valor)}</span>
        </div>

        {chavePix && (
          <div className="pix">
            <span>
              PIX: <b>{chavePix}</b>
            </span>
            <button className="btn pequeno" onClick={() => copiar(chavePix).then(() => avisar('Chave PIX copiada!'))}>
              Copiar
            </button>
          </div>
        )}

        {meuStatus ? (
          <p className={`meu-status ${meuStatus}`}>
            {meuStatus === 'pago' ? 'Confirmado ✅' : 'Aguardando confirmação 🟡'}
          </p>
        ) : (
          <button className="btn grande" onClick={pagarEu}>
            Paguei este jogo
          </button>
        )}

        <button className="btn secundario" onClick={() => setParaOutros((v) => !v)}>
          {paraOutros ? 'Cancelar' : 'Pagar para outro jogador'}
        </button>

        {paraOutros && (
          <div className="sub">
            <BuscaJogadores
              db={db}
              excluir={[...jaRegistrados, eu.id]}
              primeiro={selecionados}
              onCriar={cadastrarOutro}
              acao={(j) => (
                <label className="item check">
                  <input type="checkbox" checked={selecionados.includes(j.id)} onChange={() => alternar(j.id)} />
                  {j.nome}
                </label>
              )}
            />
            {selecionados.length > 0 && (
              <button className="btn grande" onClick={pagarOutros}>
                Paguei {brl(jogo.valor * selecionados.length)} ({selecionados.length})
              </button>
            )}
          </div>
        )}
      </section>

      <section className="card">
        <h3>Pagadores do dia ({pagamentos.length})</h3>
        <ul className="lista">
          {pagamentos.map(([id, p]) => (
            <li key={id} className="item linha">
              <span>
                {nomeDe(db, id)}
                {p.pagoPor !== id && <small className="muted"> · pago por {nomeDe(db, p.pagoPor)}</small>}
              </span>
              <Tag status={p.status} />
            </li>
          ))}
          {pagamentos.length === 0 && <li className="muted">Ninguém registrou ainda.</li>}
        </ul>
      </section>

      <section className="card">
        <h3>Times e resultado</h3>
        {timeA(jogo).length + timeB(jogo).length === 0 ? (
          <p className="muted">Times ainda não definidos.</p>
        ) : (
          <div className="times">
            {['A', 'B'].map((t) => (
              <div key={t} className="time">
                <div className="placar">
                  Time {t} <b>{jogo.placar?.[t] ?? '-'}</b>
                </div>
                <ul>
                  {(t === 'A' ? timeA(jogo) : timeB(jogo)).map((id) => (
                    <li key={id} className={!jogo.pagamentos?.[id] && emTime(jogo, id) ? 'sem-pagar' : ''}>
                      {nomeDe(db, id)}
                      {!jogo.pagamentos?.[id] && ' 🔴'}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  )
}

/** Dívidas de meses anteriores: as minhas e as da galera. */
function Pendencias({ db, eu, salvar }) {
  const [verGalera, setVerGalera] = useState(false)
  const minhas = listaDividas(db, eu.id)
  const galera = listaDividas(db).filter((d) => d.jogador !== eu.id && d.status === 'devendo')
  const totalDevendo = minhas.filter((d) => d.status === 'devendo').reduce((s, d) => s + Number(d.valor), 0)

  function pagarDivida(d) {
    const quem = d.jogador === eu.id ? '' : ` de ${nomeDe(db, d.jogador)}`
    if (!confirm(`Confirmar pagamento de ${brl(d.valor)} da dívida${quem} (${formatarData(d.data)})?`)) return
    const { chave, ...divida } = d
    salvar(
      { [`devedores/${chave}`]: { ...divida, status: 'pendente', pagoPor: eu.id } },
      'Pagamento registrado! Aguardando confirmação.',
    )
  }

  if (minhas.length === 0 && galera.length === 0) return null

  return (
    <section className="card">
      {minhas.length > 0 && (
        <>
          <div className="linha">
            <h3>Minhas pendências</h3>
            {totalDevendo > 0 && <span className="valor devendo">{brl(totalDevendo)}</span>}
          </div>
          <ul className="lista">
            {minhas.map((d) => (
              <li key={d.chave} className="item linha">
                <span>
                  {formatarData(d.data)} <small className="muted">{formatarMes(d.data.slice(0, 7))}</small> ·{' '}
                  {brl(d.valor)}
                </span>
                {d.status === 'devendo' ? (
                  <button className="btn pequeno" onClick={() => pagarDivida(d)}>
                    Paguei
                  </button>
                ) : (
                  <Tag status="pendente" />
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      {galera.length > 0 && (
        <>
          <button className="link" onClick={() => setVerGalera((v) => !v)}>
            {verGalera ? 'Esconder' : 'Ver'} dívidas da galera ({galera.length})
          </button>
          {verGalera && (
            <ul className="lista">
              {galera.map((d) => (
                <li key={d.chave} className="item linha">
                  <span>
                    {nomeDe(db, d.jogador)} <small className="muted">{formatarData(d.data)}</small> · {brl(d.valor)}
                  </span>
                  <button className="btn pequeno secundario" onClick={() => pagarDivida(d)}>
                    Paguei por ele(a)
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}
