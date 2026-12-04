import { BuscaJogadores } from '../components'
import { criarJogador } from '../firebase'

export default function Identificar({ db, onEu, avisar }) {
  async function novo(nome) {
    try {
      onEu(await criarJogador(nome))
    } catch (e) {
      avisar('Erro ao cadastrar: ' + e.message)
    }
  }

  return (
    <div className="card">
      <h2>Quem é você?</h2>
      <p className="muted">Escolha seu nome. Se for novo, digite e toque em cadastrar.</p>
      <BuscaJogadores
        db={db}
        onCriar={novo}
        acao={(j) => (
          <button className="item" onClick={() => onEu(j)}>
            {j.nome}
          </button>
        )}
      />
    </div>
  )
}
