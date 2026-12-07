import { API_KEY_STORAGE_KEY, getApiKey, removeApiKey, setApiKey } from '../../../src/lib/apiKey.js'

const VALID_KEY = 'sk-ant-1234567890abcdefghijklmnop'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('apiKey storage', () => {
  it('returns null when no key is stored', () => {
    expect(getApiKey()).toBeNull()
  })

  it('stores the trimmed key in localStorage and reads it back', () => {
    expect(setApiKey(`  ${VALID_KEY}  `)).toBe(VALID_KEY)
    expect(localStorage.getItem(API_KEY_STORAGE_KEY)).toBe(VALID_KEY)
    expect(getApiKey()).toBe(VALID_KEY)
  })

  it('rejects a too-short key and leaves the stored key untouched', () => {
    setApiKey(VALID_KEY)
    expect(() => setApiKey('sk-ant-short')).toThrow('API key appears to be too short')
    expect(getApiKey()).toBe(VALID_KEY)
  })

  it('accepts a key without the sk-ant- prefix (warning only)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(setApiKey('custom-key-1234567890')).toBe('custom-key-1234567890')
    expect(warn).toHaveBeenCalled()
  })

  it('removeApiKey clears the stored key', () => {
    setApiKey(VALID_KEY)
    removeApiKey()
    expect(getApiKey()).toBeNull()
    expect(localStorage.getItem(API_KEY_STORAGE_KEY)).toBeNull()
  })

  it('returns null when storage is unavailable', () => {
    vi.spyOn(localStorage, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    expect(getApiKey()).toBeNull()
  })
})
