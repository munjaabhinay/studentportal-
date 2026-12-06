import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Runs an async loader on mount (and whenever `deps` change) and keeps
 * { data, error, loading } in state. `reload()` runs it again.
 */
export function useAsync(loader, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true })
  const latest = useRef(0)

  const run = useCallback(async () => {
    const callId = ++latest.current
    setState((s) => ({ ...s, loading: true, error: null }))
    try {
      const data = await loader()
      if (callId === latest.current) setState({ data, error: null, loading: false })
    } catch (error) {
      if (callId === latest.current) setState((s) => ({ ...s, error, loading: false }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  useEffect(() => { run() }, [run])

  const setData = useCallback((update) => {
    setState((s) => ({ ...s, data: typeof update === 'function' ? update(s.data) : update }))
  }, [])

  return { ...state, reload: run, setData }
}
