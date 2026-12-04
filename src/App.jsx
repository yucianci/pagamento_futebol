import { useCallback, useEffect, useRef, useState } from 'react'
import { configurado, ouvirBanco } from './firebase'
import { Avatar, Sheet, Vazio } from './components'
import { AdminIdContexto } from './contexto'
import { datasDosJogos, hoje } from './data'
import Identificar, { AguardandoAprovacao } from './screens/Identificar'
import Pagar from './screens/Pagar'
import Jogo from './screens/Jogo'
import Admin from './screens/Admin'

const CHAVE_EU = 'futebol.eu'
const CHAVE_CACHE = 'futebol.cache'

/** Rotas por hash: #/  |  #/dia/AAAA-MM-DD  |  #/admin */
function lerRota() {
  const h = location.hash.replace(/^#\/?/, '')
  // aceita #/admin, #admin, #/admin/ e também /admin (sem #)
  if (/^admin\/?$/i.test(h) || /\/admin\/?$/i.test(location.pathname)) return { tela: 'admin' }
  const m = h.match(/^dia\/(\d{4}-\d{2}-\d{2})$/)
  return { tela: 'jogador', dia: m ? m[1] : null }
}

function ler(chave) {
  try {
    return JSON.parse(localStorage.getItem(chave))
  } catch {
    return null
  }
}

export default function App() {
  const [rota, setRota] = useState(lerRota)
  // Abre na hora com a última cópia salva no celular; o banco ao vivo atualiza em seguida.
  const [db, setDb] = useState(() => (configurado ? ler(CHAVE_CACHE) : null))
  const [aoVivo, setAoVivo] = useState(false)
  const [erro, setErro] = useState(null)
  const [demorando, setDemorando] = useState(false)
  const [eu, setEuEstado] = useState(() => ler(CHAVE_EU))
  const [aba, setAba] = useState('pagar')
  const [perfil, setPerfil] = useState(false)
  const [aviso, setAviso] = useState(null)
  const timer = useRef()

  useEffect(() => {
    const f = () => setRota(lerRota())
    window.addEventListener('hashchange', f)
    return () => window.removeEventListener('hashchange', f)
  }, [])

  // O banco inteiro é um JSON pequeno: escutamos tudo em tempo real.
  useEffect(() => {
    if (!configurado) return
    const t = setTimeout(() => setDemorando(true), 8000)
    const parar = ouvirBanco(
      (dados) => {
        clearTimeout(t)
        setDb(dados)
        setAoVivo(true)
        setErro(null)
        try {
          localStorage.setItem(CHAVE_CACHE, JSON.stringify(dados))
        } catch {
          /* sem espaço: tudo bem, só não abre instantâneo */
        }
      },
      (e) => setErro(e.message),
    )
    return () => {
      clearTimeout(t)
      parar()
    }
  }, [])

  const avisar = useCallback((msg) => {
    setAviso(msg)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setAviso(null), 3000)
  }, [])

  const setEu = useCallback((j) => {
    if (j) localStorage.setItem(CHAVE_EU, JSON.stringify({ id: j.id, nome: j.nome }))
    else localStorage.removeItem(CHAVE_EU)
    setEuEstado(j)
  }, [])

  const fecharPerfil = useCallback(() => setPerfil(false), [])

  // Usa sempre o nome atual do banco; se o jogador foi removido, pede identificação de novo.
  const euAtual = eu && db?.jogadores?.[eu.id] ? { id: eu.id, nome: db.jogadores[eu.id].nome } : null
  const admin = rota.tela === 'admin'

  let conteudo
  if (!configurado) {
    conteudo = (
      <Vazio icone="⚙️" titulo="Configuração pendente">
        Crie o arquivo <code>.env</code> com os dados do Firebase (veja o README).
      </Vazio>
    )
  } else if (erro) {
    conteudo = <Vazio icone="⚠️" titulo="Não deu para carregar">{erro}</Vazio>
  } else if (!db) {
    conteudo = (
      <div className="carregando">
        <span className="bola">⚽</span>
        <p className="muted">{demorando ? 'Sem conexão? Verifique sua internet.' : 'Carregando…'}</p>
      </div>
    )
  } else if (admin) {
    conteudo = <Admin db={db} aoVivo={aoVivo} avisar={avisar} setEu={setEu} />
  } else if (!euAtual && eu && Object.values(db.cadastros || {}).some((c) => c?.id === eu.id)) {
    conteudo = <AguardandoAprovacao nome={eu.nome} onTrocar={() => setEu(null)} />
  } else if (!euAtual) {
    conteudo = <Identificar db={db} onEu={setEu} avisar={avisar} />
  } else {
    // dia em foco: o do link; sem link, o jogo de hoje (se houver)
    const diaFoco = rota.dia || (db.jogos?.[hoje()] ? hoje() : null)
    conteudo = (
      <>
        <div className="abas" role="tablist">
          {[
            ['pagar', 'Pagar'],
            ['jogo', 'Jogo'],
          ].map(([id, rotulo]) => (
            <button key={id} role="tab" aria-selected={aba === id} className={aba === id ? 'ativa' : ''} onClick={() => setAba(id)}>
              {rotulo}
            </button>
          ))}
        </div>
        {aba === 'pagar' ? (
          <Pagar db={db} eu={euAtual} diaFoco={diaFoco} avisar={avisar} verJogo={() => setAba('jogo')} />
        ) : (
          <Jogo db={db} eu={euAtual} diaInicial={rota.dia || datasDosJogos(db)[0]} />
        )}
      </>
    )
  }

  return (
    <AdminIdContexto.Provider value={db?.config?.adminJogadorId ?? null}>
      <header className="topo">
        <a href="#/" className="marca">
          <span>⚽</span>
          <b>
            Society <em>Pay</em>
          </b>
        </a>
        {db && !aoVivo && <span className="selo apagado">atualizando…</span>}
        {admin ? (
          <span className="selo">Admin</span>
        ) : (
          euAtual && (
            <button className="perfil" onClick={() => setPerfil(true)} aria-label="Perfil">
              <Avatar id={euAtual.id} nome={euAtual.nome} pequeno />
            </button>
          )
        )}
      </header>

      <main className={admin ? 'com-tabbar' : ''}>{conteudo}</main>

      {perfil && euAtual && (
        <Sheet titulo="Perfil" onFechar={fecharPerfil}>
          <div className="perfil-info">
            <Avatar id={euAtual.id} nome={euAtual.nome} />
            <div>
              <b>{euAtual.nome}</b>
              <p className="muted pequeno">Salvo neste aparelho</p>
            </div>
          </div>
          <p className="dica-app">
            📲 <b>Dica:</b> no menu do navegador, toque em <b>Adicionar à tela inicial</b> para abrir como um app.
          </p>
          <button
            className="btn suave largo"
            onClick={() => {
              setPerfil(false)
              setEu(null)
            }}
          >
            Não sou eu · trocar
          </button>
          <button
            className="link-discreto"
            onClick={() => {
              location.hash = '#/admin'
              setPerfil(false)
            }}
          >
            Área do admin
          </button>
        </Sheet>
      )}

      {aviso && (
        <div className={admin ? 'aviso alto' : 'aviso'} role="status">
          {aviso}
        </div>
      )}
    </AdminIdContexto.Provider>
  )
}

