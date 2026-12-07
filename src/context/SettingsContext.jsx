import { createContext, useContext } from 'react'

/** Provides `openSettings()` so nested components (e.g. ErrorBanner) can open the Settings modal. */
export const SettingsContext = createContext({ openSettings: () => {} })

export function useSettings() {
  return useContext(SettingsContext)
}
