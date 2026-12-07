import { fireEvent, render, screen } from '@testing-library/react'
import ScaleSelector from '../../../src/components/ScaleSelector.jsx'

describe('ScaleSelector', () => {
  it('reports the clicked value and marks the selected one as pressed', () => {
    const onChange = vi.fn()
    render(<ScaleSelector value={2} onChange={onChange} label="רמת דחיפות" />)

    const group = screen.getByRole('group', { name: 'רמת דחיפות' })
    expect(group).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '2' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: '4' })).toHaveAttribute('aria-pressed', 'false')

    fireEvent.click(screen.getByRole('button', { name: '4' }))
    expect(onChange).toHaveBeenCalledWith(4)
  })

  it('clicking the selected value clears it', () => {
    const onChange = vi.fn()
    render(<ScaleSelector value={3} onChange={onChange} ariaLabel="דירוג" />)
    fireEvent.click(screen.getByRole('button', { name: '3' }))
    expect(onChange).toHaveBeenCalledWith(null)
  })

  it('uses ariaLabel when there is no visible label', () => {
    render(<ScaleSelector value={undefined} onChange={() => {}} ariaLabel="דירוג כלים" />)
    expect(screen.getByRole('group', { name: 'דירוג כלים' })).toBeInTheDocument()
    expect(screen.getAllByRole('button')).toHaveLength(5)
    for (const button of screen.getAllByRole('button')) {
      expect(button).toHaveAttribute('aria-pressed', 'false')
    }
  })

  it('renders smaller buttons for size="small"', () => {
    render(<ScaleSelector value={1} onChange={() => {}} ariaLabel="x" size="small" />)
    expect(screen.getByRole('button', { name: '1' })).toHaveStyle({ width: '28px', height: '28px' })
  })
})
