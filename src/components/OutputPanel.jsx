import { useEffect, useRef, useState } from 'react'
import { Copy, Check } from 'lucide-react'

/** Generated document panel. Content is rendered as plain text — never as HTML. */
export default function OutputPanel({ content, isLoading = false }) {
  const [copied, setCopied] = useState(false)
  const timerRef = useRef(null)

  useEffect(() => () => clearTimeout(timerRef.current), [])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content)
      setCopied(true)
      clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => setCopied(false), 2000)
    } catch (error) {
      console.error('Failed to copy:', error)
    }
  }

  return (
    <div className="output-panel">
      <div className="output-panel__header">
        <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
          פלט מוכן
        </span>
        <button
          type="button"
          onClick={handleCopy}
          disabled={isLoading || !content}
          className={`btn-secondary ${copied ? 'btn-primary' : ''}`}
          style={{ padding: '0.375rem 0.875rem', fontSize: '0.8125rem' }}
        >
          {copied ? (
            <>
              <Check size={14} />
              הועתק!
            </>
          ) : (
            <>
              <Copy size={14} />
              העתק
            </>
          )}
        </button>
      </div>

      <div className="output-panel__content" aria-live="polite">
        {isLoading ? (
          <div
            className="flex items-center gap-2 loading-dots"
            style={{ color: 'var(--text-secondary)' }}
          >
            <span>מייצר</span>
            <span>.</span>
            <span>.</span>
            <span>.</span>
          </div>
        ) : content ? (
          <div className="output-doc whitespace-pre-wrap">{content}</div>
        ) : (
          <div className="text-center py-8" style={{ color: 'var(--text-muted)' }}>
            לחץ על "ייצר מסמך" כדי ליצור פלט
          </div>
        )}
      </div>
    </div>
  )
}
