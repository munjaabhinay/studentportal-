import { createContext, useCallback, useContext, useRef, useState } from 'react'
import Modal from './Modal'

const ConfirmContext = createContext(null)

/**
 * `const confirm = useConfirm()` then `if (await confirm({...}))` —
 * a promise-based replacement for window.confirm that matches the UI.
 */
export function ConfirmProvider({ children }) {
  const [options, setOptions] = useState(null)
  const resolver = useRef(null)

  const confirm = useCallback((opts) => new Promise((resolve) => {
    resolver.current = resolve
    setOptions(opts)
  }), [])

  const close = (answer) => {
    resolver.current?.(answer)
    setOptions(null)
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {options && (
        <Modal
          title={options.title}
          onClose={() => close(false)}
          footer={(
            <>
              <button className="btn btn-secondary" onClick={() => close(false)}>Cancel</button>
              <button
                className={`btn ${options.danger ? 'btn-danger' : 'btn-primary'}`}
                onClick={() => close(true)}
                autoFocus
              >
                {options.confirmLabel || 'Confirm'}
              </button>
            </>
          )}
        >
          {options.message}
        </Modal>
      )}
    </ConfirmContext.Provider>
  )
}

export const useConfirm = () => useContext(ConfirmContext)
