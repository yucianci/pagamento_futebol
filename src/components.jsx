// Componentes pequenos reaproveitados pelas telas.
import { useState } from 'react'
import { listaJogadores } from './data'

const normalizar = (s) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

const ROTULOS = {
  pago: 'Pago',
  pendente: 'Pendente',
  devendo: 'Não pagou',
}

export function Tag({ status }) {
  if (!status) return null
  return <span className={`tag ${status}`}>{ROTULOS[status]}</span>
}

/**
 * Lista de jogadores com busca.
 * - acao(jogador): o que renderizar em cada linha
 * - onCriar(nome): se passado, permite cadastrar o nome digitado
 * - excluir: ids que não aparecem; primeiro: ids que vão para o topo
 */
export function BuscaJogadores({ db, acao, onCriar, excluir = [], primeiro = [], placeholder = 'Buscar nome…' }) {
  const [q, setQ] = useState('')
  const termo = normalizar(q)
  const todos = listaJogadores(db)
  const lista = todos
    .filter((j) => !excluir.includes(j.id) && normalizar(j.nome).includes(termo))
    .sort((a, b) => primeiro.includes(b.id) - primeiro.includes(a.id))
  const existe = todos.some((j) => normalizar(j.nome) === termo)

  return (
    <div className="busca">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} maxLength={30} />
      <ul className="lista">
        {lista.map((j) => (
          <li key={j.id}>{acao(j)}</li>
        ))}
        {lista.length === 0 && !q && <li className="muted">Ninguém por aqui.</li>}
      </ul>
      {onCriar && termo && !existe && (
        <button
          className="btn secundario"
          onClick={() => {
            onCriar(q.trim())
            setQ('')
          }}
        >
          + Cadastrar “{q.trim()}”
        </button>
      )}
    </div>
  )
}
