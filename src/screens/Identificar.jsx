import { BuscaJogadores } from '../components'
import { pedirCadastro, VAGAS_CADASTRO } from '../firebase'

/** Primeira tela: a pessoa toca no próprio nome (só digita se for nova). */
export default function Identificar({ db, onEu, avisar }) {
  const temJogadores = Object.keys(db.jogadores || {}).length > 0
  // só 5 pedidos podem esperar o admin ao mesmo tempo; lotou, ninguém novo consegue pedir
  const lotado = Object.values(db.cadastros || {}).filter(Boolean).length >= VAGAS_CADASTRO

  async function novo(nome) {
    try {
      onEu(await pedirCadastro(db, nome))
    } catch (e) {
      avisar(
        e.message === 'LOTADO'
          ? `Já tem ${VAGAS_CADASTRO} cadastros esperando aprovação. Peça ao admin no grupo para liberar.`
          : 'Erro ao cadastrar: ' + e.message,
      )
    }
  }

  function querCadastrar() {
    const campo = document.getElementById('campo-nome')
    campo?.focus()
    campo?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    avisar('Digite seu nome e toque em “Cadastrar”. O admin precisa aprovar.')
  }

  return (
    <div className="boas-vindas identificar">
      <div className="cabeca hero-estadio">
        <span className="hero-rotulo">⚽ Bem-vindo ao Society Pay</span>
        <h1>Quem é você?</h1>
        <p>
          {temJogadores ? 'Toque no seu nome.' : 'Digite seu nome para entrar.'} Só precisa fazer isso uma vez neste celular.
        </p>
      </div>
      <BuscaJogadores
        db={db}
        onCriar={lotado ? undefined : novo}
        onEscolher={onEu}
        placeholder={temJogadores ? 'Buscar nome' : 'Seu nome'}
        autoFocus={!temJogadores}
        idCampo="campo-nome"
        rolagem
      />
      {lotado ? (
        <p className="aviso-bloco centro">
          <b>Cadastros novos lotados.</b> Já tem {VAGAS_CADASTRO} pessoas esperando aprovação. Peça ao admin no grupo e tente de novo
          depois.
        </p>
      ) : (
        temJogadores && (
          <button className="btn suave largo btn-cadastrar" onClick={querCadastrar}>
            + Não estou na lista · cadastrar
          </button>
        )
      )}
      <a className="link-discreto" href="#/admin">
        Área do admin
      </a>
    </div>
  )
}

/** Depois de pedir cadastro: espera o admin aprovar (a tela muda sozinha quando ele aprovar). */
export function AguardandoAprovacao({ nome, onTrocar }) {
  return (
    <div className="boas-vindas">
      <div className="cabeca hero-estadio">
        <span className="hero-rotulo">⏳ Cadastro enviado</span>
        <h1>Quase lá, {nome.split(' ')[0]}!</h1>
        <p>O admin precisa aprovar seu cadastro. Assim que ele aprovar, esta tela muda sozinha e você já pode pagar.</p>
      </div>
      <p className="dica centro">Pode fechar o site: seu nome fica salvo neste celular.</p>
      <button className="link-discreto" onClick={onTrocar}>
        Não sou eu · voltar
      </button>
    </div>
  )
}
