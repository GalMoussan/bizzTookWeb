import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { Storage } from 'happy-dom'
import { afterEach } from 'vitest'

// Node ≥25 defines its own (disabled) global `localStorage`, which shadows happy-dom's.
for (const name of ['localStorage', 'sessionStorage']) {
  if (!globalThis[name]) {
    Object.defineProperty(globalThis, name, { value: new Storage(), configurable: true })
  }
}

afterEach(() => {
  cleanup()
  localStorage.clear()
})
