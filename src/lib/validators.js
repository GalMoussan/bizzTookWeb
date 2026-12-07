/**
 * Input validation utilities (port of electron/validators.ts)
 */

export function validateClientId(clientId) {
  if (typeof clientId !== 'number' || !Number.isInteger(clientId) || clientId <= 0) {
    throw new Error('Invalid client ID')
  }
  return clientId
}

export function validateStage(stage) {
  if (typeof stage !== 'number' || !Number.isInteger(stage) || stage < 1 || stage > 5) {
    throw new Error('Invalid stage number (must be 1-5)')
  }
  return stage
}

export function validateNonEmptyString(value, fieldName) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`${fieldName} must be a non-empty string`)
  }
  return value.trim()
}

export function validateString(value, fieldName) {
  if (typeof value !== 'string') {
    throw new Error(`${fieldName} must be a string`)
  }
  return value
}

export function validateNumber(value, fieldName) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`${fieldName} must be a valid number`)
  }
  return value
}

export function validateScaleValue(value) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 5) {
    throw new Error('Scale value must be an integer between 1 and 5')
  }
  return value
}

export function validateApiKey(key) {
  if (typeof key !== 'string') {
    throw new Error('API key must be a string')
  }

  const trimmedKey = key.trim()

  // Lenient: only warn if the format looks wrong
  if (!trimmedKey.startsWith('sk-ant-')) {
    console.warn('API key does not start with sk-ant-, this may not be a valid Anthropic key')
  }

  if (trimmedKey.length < 20) {
    throw new Error('API key appears to be too short (minimum 20 characters)')
  }

  return trimmedKey
}

export function sanitizeFilename(filename) {
  // Remove path traversal attempts and invalid characters
  return filename
    .replace(/[/\\]/g, '') // Remove path separators
    .replace(/\.\./g, '') // Remove parent directory references
    .replace(/[<>:"|?*]/g, '') // Remove invalid filename characters
    .trim()
}
