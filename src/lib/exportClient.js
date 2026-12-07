import * as api from './api.js'
import { flush } from './saveQueue.js'
import { sanitizeFilename } from './validators.js'

/** `${sanitizeFilename(name)}_${YYYY-MM-DD}.json` (local date). */
export function exportFileName(name, date = new Date()) {
  const yyyy = date.getFullYear()
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `${sanitizeFilename(name) || 'client'}_${yyyy}-${mm}-${dd}.json`
}

export function downloadText(fileName, text, mimeType = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type: mimeType }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

/** Flushes pending saves, builds the export JSON and triggers a download. */
export async function exportClient(clientId, clientName) {
  await flush()
  const json = await api.exportClientData(clientId)
  const fileName = exportFileName(clientName)
  downloadText(fileName, json)
  return fileName
}
