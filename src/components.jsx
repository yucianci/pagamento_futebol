// Componentes pequenos reaproveitados pelas telas.
import { useContext, useEffect, useRef, useState } from 'react'
import { AdminIdContexto } from './contexto'
import { brl, copiar, dataCurta, iniciais, listaJogadores, matiz } from './data'
import { useVoltar } from './useVoltar'

const normalizar = (s) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

const ROTULOS = { pago: 'Pago', pendente: 'Pendente', devendo: 'Em aberto' }

/** Bolinha colorida + texto do status. */
export function Status({ status, ponto }) {
  if (!status) return null
  return (
    <span className={`status ${status}`}>
      <i />
      {!ponto && ROTULOS[status]}
    </span>
  )
}

export function Avatar({ nome, id, pequeno }) {
  const adminId = useContext(AdminIdContexto)
  const admin = id != null && id === adminId
  return (
    <span className={'avatar' + (pequeno ? ' pequeno' : '') + (admin ? ' admin' : '')} style={{ '--h': matiz(nome) }} aria-hidden>
      {iniciais(nome)}
    </span>
  )
}

/** "R$ 30,00" com o "R$" menor (para valores em destaque). */
export function Dinheiro({ valor }) {
  const [moeda, ...resto] = brl(valor).split(/\s/)
  return (
    <>
      <span className="moeda">{moeda}</span>
      {resto.join(' ')}
    </>
  )
}

/** Placar estilo painel de LED sobre o gramado. Vira botão se receber onClick. */
export function Placar({ data, jogo, onClick, rodape }) {
  const A = jogo?.placar?.A
  const B = jogo?.placar?.B
  const tem = A != null && B != null
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag className="placar-estadio" onClick={onClick}>
      <div className="ph">
        <span>{dataCurta(data)}</span>
        {tem ? <span className="tag-final">Final</span> : <span className="tag">{brl(jogo?.valor)} / pessoa</span>}
      </div>
      <div className="score">
        <span className="t">Time A</span>
        <strong className={tem && A > B ? 'vence' : undefined}>{tem ? A : '–'}</strong>
        <span className="x">×</span>
        <strong className={tem && B > A ? 'vence' : undefined}>{tem ? B : '–'}</strong>
        <span className="t">Time B</span>
      </div>
      {rodape && <span className="rodape-placar">{rodape}</span>}
    </Tag>
  )
}

/** Botão que copia um texto e mostra "Copiado ✓" por 2 segundos. */
export function BotaoCopiar({ texto, rotulo = 'Copiar', className = 'btn suave pequeno' }) {
  const [ok, setOk] = useState(false)
  return (
    <button
      className={className}
      onClick={async () => {
        await copiar(texto)
        setOk(true)
        setTimeout(() => setOk(false), 2000)
      }}
    >
      {ok ? 'Copiado ✓' : rotulo}
    </button>
  )
}

/**
 * Confirmação em dois toques, sem janela extra:
 * o 1º toque troca o texto para `confirmar`, o 2º (em até 4 s) executa.
 */
export function BotaoConfirmar({ children, confirmar = 'Toque para confirmar', onConfirmar, className = 'btn', disabled, rotulo }) {
  const [armado, setArmado] = useState(false)
  const t = useRef()
  useEffect(() => () => clearTimeout(t.current), [])
  return (
    <button
      type="button"
      className={`${className}${armado ? ' armado' : ''}`}
      disabled={disabled}
      aria-label={rotulo}
      onClick={(e) => {
        e.preventDefault() // dentro de <summary> não abre/fecha a sanfona
        if (armado) {
          clearTimeout(t.current)
          setArmado(false)
          onConfirmar()
        } else {
          setArmado(true)
          t.current = setTimeout(() => setArmado(false), 4000)
        }
      }}
    >
      {armado ? confirmar : children}
    </button>
  )
}

/** Caixa de pergunta no meio da tela (fica por cima de tudo, inclusive dos painéis). */
export function Pergunta({ icone, titulo, children, sim, nao, onSim, onNao }) {
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onNao()
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [onNao])
  return (
    <div className="pergunta-fundo" onClick={onNao}>
      <div className="pergunta" role="alertdialog" aria-modal="true" aria-label={titulo} onClick={(e) => e.stopPropagation()}>
        {icone && <div className="pergunta-icone">{icone}</div>}
        <h2>{titulo}</h2>
        <div className="muted pergunta-texto">{children}</div>
        <button className="btn grande largo" onClick={onSim}>
          {sim}
        </button>
        <button className="btn suave largo" onClick={onNao}>
          {nao}
        </button>
      </div>
    </div>
  )
}

/** Painel que sobe de baixo da tela. Fecha com ✕, toque fora, arrastar para baixo ou "voltar". */
export function Sheet({ titulo, onFechar, children, rodape }) {
  const [arrasto, setArrasto] = useState(0)
  const inicio = useRef(null)
  useVoltar(true, onFechar)

  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onFechar()
    document.addEventListener('keydown', esc)
    document.body.classList.add('travado')
    return () => {
      document.removeEventListener('keydown', esc)
      document.body.classList.remove('travado')
    }
  }, [onFechar])

  const toque = {
    onTouchStart: (e) => (inicio.current = e.touches[0].clientY),
    onTouchMove: (e) => inicio.current != null && setArrasto(Math.max(0, e.touches[0].clientY - inicio.current)),
    onTouchEnd: () => {
      inicio.current = null
      if (arrasto > 90) onFechar()
      else setArrasto(0)
    },
  }

  return (
    <div className="sheet-fundo" onClick={onFechar}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        onClick={(e) => e.stopPropagation()}
        style={arrasto ? { transform: `translateY(${arrasto}px)`, transition: 'none' } : undefined}
      >
        <div className="sheet-topo" {...toque}>
          <span className="alca" />
          <div className="linha">
            <h2>{titulo}</h2>
            <button className="fechar" onClick={onFechar} aria-label="Fechar">
              ✕
            </button>
          </div>
        </div>
        <div className="sheet-corpo">{children}</div>
        {rodape && <div className="sheet-rodape">{rodape}</div>}
      </div>
    </div>
  )
}

/**
 * Lista de jogadores com busca.
 * - acao(jogador): conteúdo à direita de cada linha (ou onEscolher para linha clicável)
 * - onCriar(nome): se passado, permite cadastrar o nome digitado
 * - excluir: ids que não aparecem; primeiro: ids que vão para o topo
 */
export function BuscaJogadores({
  db,
  onEscolher,
  acao,
  detalhe,
  onCriar,
  excluir = [],
  primeiro = [],
  placeholder = 'Buscar nome',
  autoFocus,
  limite,
  rolagem,
  idCampo,
}) {
  const [q, setQ] = useState('')
  const termo = normalizar(q)
  const todos = listaJogadores(db)
  let lista = todos
    .filter((j) => !excluir.includes(j.id) && normalizar(j.nome).includes(termo))
    .sort((a, b) => primeiro.includes(b.id) - primeiro.includes(a.id))
  const total = lista.length
  if (limite && !termo) lista = lista.slice(0, limite)
  const existe = todos.some((j) => normalizar(j.nome) === termo)

  return (
    <div className={rolagem ? 'busca rolagem' : 'busca'}>
      <input
        id={idCampo}
        className="campo-busca"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={placeholder}
        maxLength={30}
        autoFocus={autoFocus}
        enterKeyHint="search"
      />
      <ul className="lista">
        {lista.map((j) => (
          <li key={j.id}>
            {onEscolher ? (
              <button className="linha-item" onClick={() => onEscolher(j)}>
                <Avatar nome={j.nome} id={j.id} />
                <span className="cresce">{j.nome}</span>
                {detalhe?.(j)}
                <span className="seta">›</span>
              </button>
            ) : (
              <div className="linha-item">
                <Avatar nome={j.nome} id={j.id} />
                <span className="cresce">
                  {j.nome}
                  {detalhe?.(j)}
                </span>
                {acao(j)}
              </div>
            )}
          </li>
        ))}
        {limite && !termo && total > lista.length && (
          <li className="dica">+{total - lista.length} pessoas · digite para buscar</li>
        )}
      </ul>
      {onCriar && termo && !existe && (
        <button
          className="linha-item novo"
          onClick={() => {
            onCriar(q.trim())
            setQ('')
          }}
        >
          <span className="avatar mais">+</span>
          <span className="cresce">
            Cadastrar <b>{q.trim()}</b>
          </span>
        </button>
      )}
    </div>
  )
}

/** Estado vazio / informativo centralizado. */
export function Vazio({ icone, titulo, children }) {
  return (
    <div className="vazio">
      <div className="vazio-icone">{icone}</div>
      <h2>{titulo}</h2>
      {children && <p className="muted">{children}</p>}
    </div>
  )
}
