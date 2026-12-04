import { useEffect, useRef, useState } from 'react'
import { Avatar, Status, Vazio } from '../components'
import { brl, dataCurta, datasDosJogos, ehGoleiro, nomeDe, participantes, statusNoJogo, temTimes, timeA, timeB } from '../data'

/** Placar, times e quem já pagou de um dia. Só leitura. */
export default function Jogo({ db, eu, diaInicial }) {
  const datas = datasDosJogos(db)
  const [dia, setDia] = useState(diaInicial)
  const jogo = db.jogos?.[dia]
  const ativo = useRef(null)

  // centraliza o dia escolhido na faixa de datas (rolagem lateral no celular)
  useEffect(() => {
    const el = ativo.current
    if (el) el.parentElement.scrollTo({ left: el.offsetLeft - el.parentElement.clientWidth / 2 + el.offsetWidth / 2, behavior: 'smooth' })
  }, [dia])

  if (!datas.length) {
    return <Vazio icone="📅" titulo="Nenhum jogo ainda">Quando o admin criar um jogo, ele aparece aqui.</Vazio>
  }

  const pessoas = participantes(jogo).sort((a, b) => nomeDe(db, a).localeCompare(nomeDe(db, b)))
  const pagos = pessoas.filter((id) => statusNoJogo(jogo, id) === 'pago').length

  return (
    <div className="tela">
      <nav className="dias" aria-label="Dias de jogo">
        {datas.map((d) => (
          <button key={d} ref={d === dia ? ativo : null} className={d === dia ? 'dia ativo' : 'dia'} onClick={() => setDia(d)}>
            {dataCurta(d)}
            <Status status={statusNoJogo(db.jogos[d], eu.id)} ponto />
          </button>
        ))}
      </nav>

      {!jogo ? (
        <Vazio icone="📅" titulo={`Sem jogo em ${dataCurta(dia)}`}>Escolha um dos dias acima.</Vazio>
      ) : (
        <>
          <section className="card placar-card">
            <span className="rotulo centro">
              {dataCurta(dia)} · {brl(jogo.valor)} por pessoa
            </span>
            <div className="placar-grande">
              <div>
                <span>Time A</span>
                <strong>{jogo.placar?.A ?? '–'}</strong>
              </div>
              <span className="x">×</span>
              <div>
                <span>Time B</span>
                <strong>{jogo.placar?.B ?? '–'}</strong>
              </div>
            </div>
            {temTimes(jogo) ? (
              <div className="times">
                {[timeA(jogo), timeB(jogo)].map((lista, i) => (
                  <ul key={i}>
                    {lista.map((id) => (
                      <li key={id}>
                        <Status status={statusNoJogo(jogo, id)} ponto /> {nomeDe(db, id)}
                        {ehGoleiro(jogo, id) && <span className="luvinha" title="Goleiro">🧤</span>}
                      </li>
                    ))}
                  </ul>
                ))}
              </div>
            ) : (
              <p className="muted centro pequeno">Times ainda não definidos</p>
            )}
          </section>

          <section className="card">
            <div className="linha">
              <h3>Pagamentos</h3>
              <span className="muted pequeno">
                {pagos} de {pessoas.length} pagos
              </span>
            </div>
            <ul className="lista">
              {pessoas.map((id) => {
                const p = jogo.pagamentos?.[id]
                return (
                  <li key={id} className="linha-item">
                    <Avatar id={id} nome={nomeDe(db, id)} pequeno />
                    <span className="cresce">
                      {nomeDe(db, id)}
                      {ehGoleiro(jogo, id) && <span className="luvinha"> 🧤</span>}
                      {p && p.pagoPor !== id && <small className="muted"> · por {nomeDe(db, p.pagoPor)}</small>}
                    </span>
                    <Status status={statusNoJogo(jogo, id)} />
                  </li>
                )
              })}
              {pessoas.length === 0 && <li className="muted pequeno">Ninguém registrou ainda.</li>}
            </ul>
          </section>
        </>
      )}
    </div>
  )
}
