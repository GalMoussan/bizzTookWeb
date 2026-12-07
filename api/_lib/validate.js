export const ALLOWED_STAGES = new Set([1, 2, 4, 5])

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/**
 * Validate a /api/generate body. Returns an error message string, or null when valid.
 */
export function validateGenerateBody(body) {
  if (!isPlainObject(body)) return 'גוף הבקשה אינו תקין'
  const { stage, clientName, businessName, stageData, scaleData } = body
  if (!ALLOWED_STAGES.has(stage)) return 'שלב לא תקין'
  if (typeof clientName !== 'string') return 'שם לקוח לא תקין'
  if (businessName !== undefined && businessName !== null && typeof businessName !== 'string') {
    return 'שם עסק לא תקין'
  }
  if (!isPlainObject(stageData) || !Object.values(stageData).every((v) => typeof v === 'string')) {
    return 'נתוני השלב אינם תקינים'
  }
  if (
    !isPlainObject(scaleData) ||
    !Object.values(scaleData).every((v) => Number.isInteger(v) && v >= 1 && v <= 5)
  ) {
    return 'נתוני הדירוג אינם תקינים'
  }
  return null
}
