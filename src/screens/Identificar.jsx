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
    <div className="boas-vindas">
      <div className="cabeca">
        <div className="vazio-icone">👋</div>
        <h1>Quem é você?</h1>
        <p className="muted">Escolha seu nome uma vez. Ele fica salvo neste celular.</p>
      </div>
      <BuscaJogadores db={db} onCriar={novo} onEscolher={onEu} placeholder="Digite seu nome" />
      <p className="dica centro">Não achou? Digite seu nome e toque em cadastrar.</p>
    </div>
  )
}
