import { useCallback, useEffect, useRef, useState } from 'react'
import { configurado, ouvirBanco } from './firebase'
import Identificar from './screens/Identificar'
import Jogo from './screens/Jogo'
import Admin from './screens/Admin'

const CHAVE_EU = 'futebol.eu'

/** Rotas por hash: #/  |  #/dia/AAAA-MM-DD  |  #/admin */
function lerRota() {
  const h = location.hash.replace(/^#\/?/, '')
  if (h === 'admin') return { tela: 'admin' }
  const m = h.match(/^dia\/(\d{4}-\d{2}-\d{2})$/)
  return { tela: 'jogo', dia: m ? m[1] : null }
}

function lerEu() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_EU))
  } catch {
    return null
  }
}

export default function App() {
  const [rota, setRota] = useState(lerRota)
  const [db, setDb] = useState(null)
  const [erro, setErro] = useState(null)
  const [demorando, setDemorando] = useState(false)
  const [eu, setEuEstado] = useState(lerEu)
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
        setErro(null)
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
    timer.current = setTimeout(() => setAviso(null), 3500)
  }, [])

  const setEu = useCallback((j) => {
    if (j) localStorage.setItem(CHAVE_EU, JSON.stringify({ id: j.id, nome: j.nome }))
    else localStorage.removeItem(CHAVE_EU)
    setEuEstado(j)
  }, [])

  // Usa sempre o nome atual do banco; se o jogador foi removido, pede identificação de novo.
  const euAtual = eu && db?.jogadores?.[eu.id] ? { id: eu.id, nome: db.jogadores[eu.id].nome } : null

  let conteudo
  if (!configurado) {
    conteudo = (
      <div className="card">
        <h2>Configuração pendente</h2>
        <p>Crie o arquivo <code>.env</code> com os dados do Firebase (veja o README).</p>
      </div>
    )
  } else if (erro) {
    conteudo = (
      <div className="card erro">
        <h2>Erro ao carregar</h2>
        <p>{erro}</p>
      </div>
    )
  } else if (!db) {
    conteudo = (
      <p className="centro muted">{demorando ? 'Sem conexão? Verifique sua internet…' : 'Carregando…'}</p>
    )
  } else if (rota.tela === 'admin') {
    conteudo = <Admin db={db} avisar={avisar} setEu={setEu} />
  } else if (!euAtual) {
    conteudo = <Identificar db={db} onEu={setEu} avisar={avisar} />
  } else {
    conteudo = <Jogo db={db} eu={euAtual} dia={rota.dia} avisar={avisar} trocarEu={() => setEu(null)} />
  }

  return (
    <>
      <header className="topo">
        <a href="#/" className="marca">⚽ Futebol</a>
        {rota.tela === 'admin' ? <span className="selo">admin</span> : euAtual && <span>{euAtual.nome}</span>}
      </header>
      <main>{conteudo}</main>
      {aviso && <div className="aviso" role="status">{aviso}</div>}
    </>
  )
}
