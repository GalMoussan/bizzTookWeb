import { NO_API_KEY_CODE } from '../lib/api.js'
import { useSettings } from '../context/SettingsContext.jsx'

/** Inline generation error. The previously saved doc stays visible (never overwritten). */
export default function ErrorBanner({ error }) {
  const { openSettings } = useSettings()
  if (!error) return null
  const isNoKey = error.code === NO_API_KEY_CODE

  return (
    <div className="hint-warning flex items-center justify-between gap-3" role="alert">
      <span>{error.message}</span>
      {isNoKey && (
        <button
          type="button"
          onClick={openSettings}
          className="btn-secondary"
          style={{ padding: '0.25rem 0.75rem', fontSize: '0.75rem' }}
        >
          פתח הגדרות
        </button>
      )}
    </div>
  )
}
