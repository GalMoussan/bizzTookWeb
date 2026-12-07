import { useEffect, useId, useRef, useState } from 'react'
import { Eye, EyeOff, Check } from 'lucide-react'
import { getApiKey, setApiKey, removeApiKey } from '../lib/apiKey.js'

const ANTHROPIC_KEYS_URL = 'https://platform.claude.com/settings/keys'

export default function SettingsModal({ onClose }) {
  const [apiKey, setApiKeyValue] = useState(() => getApiKey() ?? '')
  const [showApiKey, setShowApiKey] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const closeTimer = useRef(null)
  const inputId = useId()

  useEffect(() => () => clearTimeout(closeTimer.current), [])

  const handleSave = () => {
    if (!apiKey.trim()) {
      alert('נא להזין מפתח API')
      return
    }

    setIsSaving(true)
    setSaveSuccess(false)
    try {
      setApiKey(apiKey)
      setSaveSuccess(true)
      closeTimer.current = setTimeout(onClose, 1500)
    } catch (error) {
      console.error('Failed to save API key:', error)
      alert(error?.message || 'שמירת המפתח נכשלה')
    } finally {
      setIsSaving(false)
    }
  }

  const handleRemove = () => {
    removeApiKey()
    setApiKeyValue('')
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content modal-content--wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${inputId}-title`}
        onClick={(e) => e.stopPropagation()}
      >
        <h2
          id={`${inputId}-title`}
          className="text-xl font-bold mb-6"
          style={{ color: 'var(--text-primary)' }}
        >
          הגדרות
        </h2>

        <div className="mb-6">
          <label htmlFor={inputId} className="field-label">
            Anthropic API Key
          </label>
          <p className="text-xs mb-3" style={{ color: 'var(--text-muted)' }}>
            המפתח נשמר בדפדפן זה בלבד ונשלח רק לשרת היישום לצורך יצירת מסמכים
          </p>

          <div className="relative">
            <input
              id={inputId}
              type={showApiKey ? 'text' : 'password'}
              value={apiKey}
              onChange={(e) => setApiKeyValue(e.target.value)}
              placeholder="sk-ant-..."
              autoComplete="off"
              spellCheck={false}
              className="input-field"
              style={{ fontFamily: 'monospace', fontSize: '13px', paddingLeft: '2.5rem' }}
            />
            <button
              type="button"
              onClick={() => setShowApiKey(!showApiKey)}
              className="absolute left-2 top-1/2 -translate-y-1/2 p-1 rounded"
              style={{ color: 'var(--text-muted)' }}
              aria-label={showApiKey ? 'הסתר מפתח' : 'הצג מפתח'}
            >
              {showApiKey ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => setApiKeyValue('')}
              className="btn-secondary"
              style={{ padding: '0.25rem 0.75rem', fontSize: '0.75rem' }}
            >
              נקה
            </button>
            <a
              href={ANTHROPIC_KEYS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary"
              style={{
                padding: '0.25rem 0.75rem',
                fontSize: '0.75rem',
                color: 'var(--accent)',
                textDecoration: 'none',
              }}
            >
              קבל מפתח API ↗
            </a>
            <button
              type="button"
              onClick={handleRemove}
              className="btn-secondary"
              style={{ padding: '0.25rem 0.75rem', fontSize: '0.75rem', color: 'var(--danger)' }}
            >
              הסר מפתח מהדפדפן
            </button>
          </div>
        </div>

        <div className="hint-info mb-6">
          <p className="mb-2 font-semibold text-sm">איך משיגים מפתח API?</p>
          <ol className="text-xs space-y-1 pr-4" style={{ listStyle: 'decimal' }}>
            <li>היכנס ל-console.anthropic.com</li>
            <li>עבור ל-Settings → API Keys</li>
            <li>לחץ על "Create Key"</li>
            <li>העתק את המפתח והדבק כאן</li>
          </ol>
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || saveSuccess}
            className={`btn-primary flex-1 ${isSaving ? 'btn-primary--generating' : ''}`}
          >
            {isSaving && 'שומר...'}
            {saveSuccess && (
              <>
                <Check size={16} />
                נשמר בהצלחה!
              </>
            )}
            {!isSaving && !saveSuccess && 'שמור'}
          </button>
          <button type="button" onClick={onClose} disabled={isSaving} className="btn-secondary flex-1">
            סגור
          </button>
        </div>
      </div>
    </div>
  )
}
