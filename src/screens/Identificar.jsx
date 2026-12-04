import { BuscaJogadores } from '../components'
import { criarJogador } from '../firebase'

/** Primeira tela: a pessoa toca no próprio nome (só digita se for nova). */
export default function Identificar({ db, onEu, avisar }) {
  const temJogadores = Object.keys(db.jogadores || {}).length > 0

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
        <p className="muted">
          {temJogadores ? 'Toque no seu nome.' : 'Digite seu nome para entrar.'} Só precisa fazer isso uma vez neste celular.
        </p>
      </div>
      <BuscaJogadores
        db={db}
        onCriar={novo}
        onEscolher={onEu}
        placeholder={temJogadores ? 'Buscar nome' : 'Seu nome'}
        autoFocus={!temJogadores}
      />
      {temJogadores && <p className="dica centro">Não está na lista? Digite seu nome e toque em cadastrar.</p>}
      <a className="link-discreto" href="#/admin">
        Área do admin
      </a>
    </div>
  )
}
