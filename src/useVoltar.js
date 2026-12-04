import { useEffect, useRef } from 'react'

/**
 * Faz o botão "voltar" do celular fechar uma camada (painel, tela de edição)
 * em vez de sair do site. Enquanto `ativo`, empilha uma entrada no histórico.
 */
export function useVoltar(ativo, onVoltar) {
  const cb = useRef(onVoltar)
  useEffect(() => {
    cb.current = onVoltar
  })
  useEffect(() => {
    if (!ativo) return
    history.pushState({ camada: true }, '')
    let porVoltar = false
    const aoVoltar = () => {
      porVoltar = true
      cb.current()
    }
    window.addEventListener('popstate', aoVoltar)
    return () => {
      window.removeEventListener('popstate', aoVoltar)
      // fechou pelo app (✕, toque fora, etc.): remove a entrada que empilhamos
      if (!porVoltar && history.state?.camada) history.back()
    }
  }, [ativo])
}
