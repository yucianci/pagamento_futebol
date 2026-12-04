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

  function querCadastrar() {
    const campo = document.getElementById('campo-nome')
    campo?.focus()
    campo?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    avisar('Digite seu nome e toque em “Cadastrar”.')
  }

  return (
    <div className="boas-vindas identificar">
      <div className="cabeca hero-estadio">
        <span className="hero-rotulo">⚽ Bem-vindo ao Society</span>
        <h1>Quem é você?</h1>
        <p>
          {temJogadores ? 'Toque no seu nome.' : 'Digite seu nome para entrar.'} Só precisa fazer isso uma vez neste celular.
        </p>
      </div>
      <BuscaJogadores
        db={db}
        onCriar={novo}
        onEscolher={onEu}
        placeholder={temJogadores ? 'Buscar nome' : 'Seu nome'}
        autoFocus={!temJogadores}
        idCampo="campo-nome"
        rolagem
      />
      {temJogadores && (
        <button className="btn suave largo btn-cadastrar" onClick={querCadastrar}>
          + Não estou na lista · cadastrar
        </button>
      )}
      <a className="link-discreto" href="#/admin">
        Área do admin
      </a>
    </div>
  )
}
