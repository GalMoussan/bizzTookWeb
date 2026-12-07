import {
  validateClientId,
  validateStage,
  validateNonEmptyString,
  validateString,
  validateNumber,
  validateScaleValue,
  validateApiKey,
  sanitizeFilename
} from '../../../src/lib/validators.js'

describe('Validator Functions', () => {
  describe('validateClientId', () => {
    it('should accept valid positive integers', () => {
      expect(validateClientId(1)).toBe(1)
      expect(validateClientId(100)).toBe(100)
      expect(validateClientId(999999)).toBe(999999)
    })

    it('should reject zero', () => {
      expect(() => validateClientId(0)).toThrow('Invalid client ID')
    })

    it('should reject negative numbers', () => {
      expect(() => validateClientId(-1)).toThrow('Invalid client ID')
      expect(() => validateClientId(-100)).toThrow('Invalid client ID')
    })

    it('should reject non-integers', () => {
      expect(() => validateClientId(1.5)).toThrow('Invalid client ID')
      expect(() => validateClientId(3.14159)).toThrow('Invalid client ID')
    })

    it('should reject non-numbers', () => {
      expect(() => validateClientId('1')).toThrow('Invalid client ID')
      expect(() => validateClientId(null)).toThrow('Invalid client ID')
      expect(() => validateClientId(undefined)).toThrow('Invalid client ID')
      expect(() => validateClientId({})).toThrow('Invalid client ID')
      expect(() => validateClientId([])).toThrow('Invalid client ID')
    })
  })

  describe('validateStage', () => {
    it('should accept valid stages 1-5', () => {
      expect(validateStage(1)).toBe(1)
      expect(validateStage(2)).toBe(2)
      expect(validateStage(3)).toBe(3)
      expect(validateStage(4)).toBe(4)
      expect(validateStage(5)).toBe(5)
    })

    it('should reject stage 0', () => {
      expect(() => validateStage(0)).toThrow('Invalid stage number (must be 1-5)')
    })

    it('should reject stage 6 and higher', () => {
      expect(() => validateStage(6)).toThrow('Invalid stage number (must be 1-5)')
      expect(() => validateStage(10)).toThrow('Invalid stage number (must be 1-5)')
    })

    it('should reject negative stages', () => {
      expect(() => validateStage(-1)).toThrow('Invalid stage number (must be 1-5)')
    })

    it('should reject non-integers', () => {
      expect(() => validateStage(1.5)).toThrow('Invalid stage number (must be 1-5)')
    })

    it('should reject non-numbers', () => {
      expect(() => validateStage('1')).toThrow('Invalid stage number (must be 1-5)')
      expect(() => validateStage(null)).toThrow('Invalid stage number (must be 1-5)')
    })
  })

  describe('validateNonEmptyString', () => {
    it('should accept non-empty strings', () => {
      expect(validateNonEmptyString('hello', 'name')).toBe('hello')
      expect(validateNonEmptyString('test value', 'field')).toBe('test value')
    })

    it('should trim whitespace', () => {
      expect(validateNonEmptyString('  hello  ', 'name')).toBe('hello')
      expect(validateNonEmptyString('\t\ntest\t\n', 'field')).toBe('test')
    })

    it('should reject empty strings', () => {
      expect(() => validateNonEmptyString('', 'name')).toThrow('name must be a non-empty string')
    })

    it('should reject whitespace-only strings', () => {
      expect(() => validateNonEmptyString('   ', 'name')).toThrow('name must be a non-empty string')
      expect(() => validateNonEmptyString('\t\n', 'name')).toThrow('name must be a non-empty string')
    })

    it('should reject non-strings', () => {
      expect(() => validateNonEmptyString(123, 'name')).toThrow('name must be a non-empty string')
      expect(() => validateNonEmptyString(null, 'name')).toThrow('name must be a non-empty string')
      expect(() => validateNonEmptyString(undefined, 'name')).toThrow('name must be a non-empty string')
    })

    it('should include field name in error message', () => {
      expect(() => validateNonEmptyString('', 'clientName')).toThrow('clientName must be a non-empty string')
    })
  })

  describe('validateString', () => {
    it('should accept any string', () => {
      expect(validateString('hello', 'field')).toBe('hello')
      expect(validateString('', 'field')).toBe('')
      expect(validateString('   ', 'field')).toBe('   ')
    })

    it('should NOT trim whitespace', () => {
      expect(validateString('  hello  ', 'field')).toBe('  hello  ')
    })

    it('should reject non-strings', () => {
      expect(() => validateString(123, 'field')).toThrow('field must be a string')
      expect(() => validateString(null, 'field')).toThrow('field must be a string')
      expect(() => validateString(undefined, 'field')).toThrow('field must be a string')
      expect(() => validateString({}, 'field')).toThrow('field must be a string')
    })
  })

  describe('validateNumber', () => {
    it('should accept valid numbers', () => {
      expect(validateNumber(0, 'value')).toBe(0)
      expect(validateNumber(1, 'value')).toBe(1)
      expect(validateNumber(-1, 'value')).toBe(-1)
      expect(validateNumber(3.14, 'value')).toBe(3.14)
      expect(validateNumber(-100.5, 'value')).toBe(-100.5)
    })

    it('should reject Infinity', () => {
      expect(() => validateNumber(Infinity, 'value')).toThrow('value must be a valid number')
      expect(() => validateNumber(-Infinity, 'value')).toThrow('value must be a valid number')
    })

    it('should reject NaN', () => {
      expect(() => validateNumber(NaN, 'value')).toThrow('value must be a valid number')
    })

    it('should reject non-numbers', () => {
      expect(() => validateNumber('123', 'value')).toThrow('value must be a valid number')
      expect(() => validateNumber(null, 'value')).toThrow('value must be a valid number')
      expect(() => validateNumber(undefined, 'value')).toThrow('value must be a valid number')
    })
  })

  describe('validateScaleValue', () => {
    it('should accept valid scale values 1-5', () => {
      expect(validateScaleValue(1)).toBe(1)
      expect(validateScaleValue(2)).toBe(2)
      expect(validateScaleValue(3)).toBe(3)
      expect(validateScaleValue(4)).toBe(4)
      expect(validateScaleValue(5)).toBe(5)
    })

    it('should reject 0', () => {
      expect(() => validateScaleValue(0)).toThrow('Scale value must be an integer between 1 and 5')
    })

    it('should reject 6 and higher', () => {
      expect(() => validateScaleValue(6)).toThrow('Scale value must be an integer between 1 and 5')
      expect(() => validateScaleValue(10)).toThrow('Scale value must be an integer between 1 and 5')
    })

    it('should reject negative values', () => {
      expect(() => validateScaleValue(-1)).toThrow('Scale value must be an integer between 1 and 5')
    })

    it('should reject non-integers', () => {
      expect(() => validateScaleValue(2.5)).toThrow('Scale value must be an integer between 1 and 5')
    })

    it('should reject non-numbers', () => {
      expect(() => validateScaleValue('3')).toThrow('Scale value must be an integer between 1 and 5')
    })
  })

  describe('validateApiKey', () => {
    beforeEach(() => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
    })

    afterEach(() => {
      vi.restoreAllMocks()
    })

    it('should accept valid Anthropic API keys', () => {
      const validKey = 'sk-ant-1234567890abcdefghijklmnopqrstuvwxyz'
      expect(validateApiKey(validKey)).toBe(validKey)
    })

    it('should trim whitespace', () => {
      const key = '  sk-ant-1234567890abcdefghijklmnopqrstuvwxyz  '
      expect(validateApiKey(key)).toBe(key.trim())
    })

    it('should accept keys not starting with sk-ant- (with warning)', () => {
      const key = 'custom-key-1234567890'
      expect(validateApiKey(key)).toBe(key)
      expect(console.warn).toHaveBeenCalledTimes(1)
    })

    it('should reject keys shorter than 20 characters', () => {
      expect(() => validateApiKey('sk-ant-short')).toThrow('API key appears to be too short')
      expect(() => validateApiKey('tooshort')).toThrow('API key appears to be too short')
    })

    it('should reject non-strings', () => {
      expect(() => validateApiKey(123)).toThrow('API key must be a string')
      expect(() => validateApiKey(null)).toThrow('API key must be a string')
      expect(() => validateApiKey(undefined)).toThrow('API key must be a string')
    })

    it('should reject empty strings', () => {
      expect(() => validateApiKey('')).toThrow('API key appears to be too short')
    })
  })

  describe('sanitizeFilename', () => {
    it('should accept safe filenames', () => {
      expect(sanitizeFilename('document.pdf')).toBe('document.pdf')
      expect(sanitizeFilename('report_2024.txt')).toBe('report_2024.txt')
      expect(sanitizeFilename('my-file.json')).toBe('my-file.json')
    })

    it('should remove path separators', () => {
      expect(sanitizeFilename('path/to/file.txt')).toBe('pathtofile.txt')
      expect(sanitizeFilename('path\\to\\file.txt')).toBe('pathtofile.txt')
    })

    it('should remove parent directory references', () => {
      expect(sanitizeFilename('../../../etc/passwd')).toBe('etcpasswd')
      expect(sanitizeFilename('file..name.txt')).toBe('filename.txt')
    })

    it('should remove invalid filename characters', () => {
      expect(sanitizeFilename('file<name>.txt')).toBe('filename.txt')
      expect(sanitizeFilename('file:name.txt')).toBe('filename.txt')
      expect(sanitizeFilename('file"name.txt')).toBe('filename.txt')
      expect(sanitizeFilename('file|name.txt')).toBe('filename.txt')
      expect(sanitizeFilename('file?name.txt')).toBe('filename.txt')
      expect(sanitizeFilename('file*name.txt')).toBe('filename.txt')
    })

    it('should trim whitespace', () => {
      expect(sanitizeFilename('  file.txt  ')).toBe('file.txt')
    })

    it('should handle path traversal attacks', () => {
      expect(sanitizeFilename('../../etc/passwd')).toBe('etcpasswd')
      expect(sanitizeFilename('..\\..\\windows\\system32\\config\\sam')).toBe('windowssystem32configsam')
    })

    it('should handle multiple consecutive dangerous characters', () => {
      expect(sanitizeFilename('<<<<<file>>>>>.txt')).toBe('file.txt')
      expect(sanitizeFilename('///\\\\\\file.txt')).toBe('file.txt')
    })

    it('should handle unicode characters', () => {
      expect(sanitizeFilename('קובץ.txt')).toBe('קובץ.txt')
      expect(sanitizeFilename('文件.txt')).toBe('文件.txt')
    })
  })
})
