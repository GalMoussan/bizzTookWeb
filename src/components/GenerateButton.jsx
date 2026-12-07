import { Sparkles } from 'lucide-react'

/**
 * Shared generate button. `large` matches Stage 1's `btn-primary text-lg` + 20px icon;
 * the default matches the plain `btn-primary` used on stages 2 and 4.
 */
export default function GenerateButton({
  label,
  busyLabel = 'מייצר מסמך...',
  onClick,
  isGenerating,
  large = false,
  disabled = false,
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isGenerating || disabled}
      className={`btn-primary ${large ? 'text-lg' : ''} ${isGenerating ? 'btn-primary--generating' : ''}`}
    >
      <Sparkles size={large ? 20 : 18} />
      {isGenerating ? busyLabel : label}
    </button>
  )
}
