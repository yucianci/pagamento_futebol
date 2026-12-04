import { useCallback, useState } from 'react'
import { BotaoConfirmar, BotaoCopiar, Avatar, BuscaJogadores, Sheet, Status } from '../components'
import { atualizar, criarJogador } from '../firebase'
import {
  aguardando,
  brl,
  caminhosPagamento,
  dataCurta,
  datasDosJogos,
  emAberto,
  rotuloItem,
  soma,
} from '../data'

/** Tela principal do jogador: quanto devo, chave PIX e "Já paguei". */
export default function Pagar({ db, eu, diaFoco, avisar, verJogo }) {
  const [desmarcados, setDesmarcados] = useState(() => new Set())
  const [outro, setOutro] = useState(false)
  const itens = emAberto(db, eu.id, diaFoco)
  const selecionados = itens.filter((i) => !desmarcados.has(i.uid))
  const total = soma(selecionados)
  const esperando = aguardando(db, eu.id)
  const chavePix = db.config?.chavePix
  const ultimo = datasDosJogos(db)[0]
  const fecharOutro = useCallback(() => setOutro(false), [])

  async function pagar() {
    try {
      await atualizar(caminhosPagamento(db, selecionados, eu.id))
      navigator.vibrate?.(30)
      setDesmarcados(new Set())
      avisar('Enviado! Agora é só aguardar a confirmação.')
    } catch (e) {
      avisar('Não foi possível registrar: ' + e.message)
    }
  }

  return (
    <div className={itens.length ? 'tela com-cta' : 'tela'}>
      <p className="ola">Oi, {eu.nome.split(' ')[0]} 👋</p>

      {itens.length > 0 ? (
        <>
          <section className="card saldo">
            <span className="rotulo">Você deve</span>
            <strong className="grana">{brl(total)}</strong>
            <Checklist itens={itens} desmarcados={desmarcados} setDesmarcados={setDesmarcados} />
          </section>

          {chavePix && (
            <section className="card pix">
              <div className="cresce">
                <span className="rotulo">Chave PIX</span>
                <b className="quebra">{chavePix}</b>
              </div>
              <BotaoCopiar texto={chavePix} />
            </section>
          )}

          <ol className="passos">
            <li>Copie a chave PIX</li>
            <li>Pague {brl(total)} no app do seu banco</li>
            <li>
              Volte e toque em <b>Já paguei</b>
            </li>
          </ol>
        </>
      ) : esperando.length > 0 ? (
        <section className="card heroi">
          <div className="selo-grande pendente">⏳</div>
          <h2>Aguardando confirmação</h2>
          <p className="muted">Você registrou {brl(soma(esperando))}. Assim que o admin confirmar, fica tudo verde.</p>
        </section>
      ) : (
        <section className="card heroi">
          <div className="selo-grande pago">✓</div>
          <h2>Tudo em dia!</h2>
          <p className="muted">Você não tem nenhum pagamento em aberto.</p>
        </section>
      )}

      {esperando.length > 0 && itens.length > 0 && (
        <section className="card">
          <h3>Aguardando confirmação</h3>
          <ul className="lista">
            {esperando.map((i) => (
              <li key={i.uid} className="linha-item">
                <span className="cresce">{rotuloItem(i)}</span>
                <span className="num">{brl(i.valor)}</span>
                <Status status="pendente" ponto />
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="atalhos">
        <button className="atalho" onClick={() => setOutro(true)}>
          <span>🤝</span>
          <span className="cresce">Pagar por outra pessoa</span>
          <span className="seta">›</span>
        </button>
        {ultimo && (
          <button className="atalho" onClick={verJogo}>
            <span>⚽</span>
            <span className="cresce">
              Jogo de {dataCurta(ultimo)}
              <ResumoPlacar jogo={db.jogos[ultimo]} />
            </span>
            <span className="seta">›</span>
          </button>
        )}
      </div>

      {itens.length > 0 && (
        <div className="barra-cta">
          <BotaoConfirmar
            className="btn grande largo"
            disabled={!selecionados.length}
            confirmar={`Confirmar envio de ${brl(total)}?`}
            onConfirmar={pagar}
          >
            Já paguei {brl(total)}
          </BotaoConfirmar>
        </div>
      )}

      {outro && <PagarPorOutro db={db} eu={eu} diaFoco={diaFoco || ultimo} avisar={avisar} onFechar={fecharOutro} />}
    </div>
  )
}

function ResumoPlacar({ jogo }) {
  if (jogo?.placar?.A == null) return null
  return (
    <small className="muted">
      {' '}
      · {jogo.placar.A} × {jogo.placar.B}
    </small>
  )
}

/** Lista de itens com caixas de seleção (todos marcados por padrão). */
function Checklist({ itens, desmarcados, setDesmarcados }) {
  const alternar = (uid) =>
    setDesmarcados((s) => {
      const n = new Set(s)
      if (n.has(uid)) n.delete(uid)
      else n.add(uid)
      return n
    })
  return (
    <ul className="lista checklist">
      {itens.map((i) => (
        <li key={i.uid}>
          <label className="linha-item">
            <input type="checkbox" checked={!desmarcados.has(i.uid)} onChange={() => alternar(i.uid)} />
            <span className="cresce">{rotuloItem(i)}</span>
            <span className="num">{brl(i.valor)}</span>
          </label>
        </li>
      ))}
    </ul>
  )
}

/** Painel para pagar por uma ou mais pessoas (jogo do dia e pendências delas). */
function PagarPorOutro({ db, eu, diaFoco, avisar, onFechar }) {
  const [pessoas, setPessoas] = useState([])
  const [desmarcados, setDesmarcados] = useState(() => new Set())
  const porPessoa = pessoas.map((id) => ({ id, itens: emAberto(db, id, diaFoco) }))
  const selecionados = porPessoa.flatMap((p) => p.itens).filter((i) => !desmarcados.has(i.uid))
  const total = soma(selecionados)
  const devendo = (id) => soma(emAberto(db, id, null))
  const comDivida = Object.keys(db.jogadores || {}).filter((id) => devendo(id) > 0)

  const adicionar = (id) => setPessoas((p) => (p.includes(id) ? p : [...p, id]))

  async function cadastrar(nome) {
    try {
      adicionar((await criarJogador(nome)).id)
    } catch (e) {
      avisar('Erro ao cadastrar: ' + e.message)
    }
  }

  async function pagar() {
    try {
      await atualizar(caminhosPagamento(db, selecionados, eu.id))
      navigator.vibrate?.(30)
      avisar('Enviado! Aguardando confirmação.')
      onFechar()
    } catch (e) {
      avisar('Não foi possível registrar: ' + e.message)
    }
  }

  return (
    <Sheet
      titulo="Pagar por outra pessoa"
      onFechar={onFechar}
      rodape={
        pessoas.length > 0 && (
          <BotaoConfirmar
            className="btn grande largo"
            disabled={!selecionados.length}
            confirmar={`Confirmar envio de ${brl(total)}?`}
            onConfirmar={pagar}
          >
            Já paguei {brl(total)}
          </BotaoConfirmar>
        )
      }
    >
      {porPessoa.map(({ id, itens }) => (
        <div key={id} className="bloco-pessoa">
          <div className="linha-item cabeca-pessoa">
            <Avatar nome={db.jogadores[id]?.nome} />
            <b className="cresce">{db.jogadores[id]?.nome}</b>
            <button className="fechar" onClick={() => setPessoas((p) => p.filter((x) => x !== id))} aria-label="Remover">
              ✕
            </button>
          </div>
          {itens.length ? (
            <Checklist itens={itens} desmarcados={desmarcados} setDesmarcados={setDesmarcados} />
          ) : (
            <p className="muted pequeno">Nada em aberto para esta pessoa.</p>
          )}
        </div>
      ))}

      <p className="rotulo">{pessoas.length ? 'Adicionar mais alguém' : 'Para quem você pagou?'}</p>
      <BuscaJogadores
        db={db}
        excluir={[eu.id, ...pessoas]}
        primeiro={comDivida}
        limite={6}
        onCriar={cadastrar}
        onEscolher={(j) => adicionar(j.id)}
        detalhe={(j) => devendo(j.id) > 0 && <span className="num devendo">{brl(devendo(j.id))}</span>}
      />
    </Sheet>
  )
}
