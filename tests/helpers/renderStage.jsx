import { render } from '@testing-library/react'
import { CompletionProvider } from '../../src/context/CompletionContext.jsx'
import { SettingsContext } from '../../src/context/SettingsContext.jsx'

/**
 * Renders a stage (or any component) inside the providers the app shell supplies.
 * Returns RTL's result plus `openSettings` (a vi.fn) and `remount()` which unmounts and
 * renders a fresh instance (use after `await flush()` to assert persistence).
 */
export function renderStage(ui, { clientId, openSettings = vi.fn() } = {}) {
  const wrap = (node) => (
    <SettingsContext.Provider value={{ openSettings }}>
      <CompletionProvider clientId={clientId}>{node}</CompletionProvider>
    </SettingsContext.Provider>
  )
  const result = render(wrap(ui))
  return {
    ...result,
    openSettings,
    remount(nextUi = ui) {
      result.unmount()
      return render(wrap(nextUi))
    },
  }
}
