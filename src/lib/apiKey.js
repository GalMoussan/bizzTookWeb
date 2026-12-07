import { validateApiKey } from './validators.js'

export const API_KEY_STORAGE_KEY = 'bizz.anthropicApiKey'

/** Returns the stored Anthropic key for this browser, or null. */
export function getApiKey() {
  try {
    return localStorage.getItem(API_KEY_STORAGE_KEY) || null
  } catch {
    return null
  }
}

/** Validates (trim, length ≥ 20, warns without sk-ant-) and stores the key. */
export function setApiKey(key) {
  const valid = validateApiKey(key)
  localStorage.setItem(API_KEY_STORAGE_KEY, valid)
  return valid
}

export function removeApiKey() {
  localStorage.removeItem(API_KEY_STORAGE_KEY)
}
