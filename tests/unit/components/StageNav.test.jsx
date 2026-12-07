import { fireEvent, render, screen } from '@testing-library/react'
import StageNav from '../../../src/components/StageNav.jsx'

function renderNav(props) {
  const onStageChange = vi.fn()
  render(<StageNav currentStage={1} completedStages={[]} onStageChange={onStageChange} {...props} />)
  return { onStageChange }
}

describe('StageNav', () => {
  it('lists the five stages in order', () => {
    renderNav()
    const nav = screen.getByRole('navigation', { name: 'שלבים' })
    expect(Array.from(nav.querySelectorAll('button'), (b) => b.textContent)).toEqual([
      '1. היכרות',
      '2. פתרון',
      '3. תהליך עסקי',
      '4. אפיון',
      '5. מסירה',
    ])
  })

  it('marks the current stage and completed (non-active) stages', () => {
    renderNav({ currentStage: 2, completedStages: [1, 2, 4] })
    const active = screen.getByRole('button', { name: '2. פתרון' })
    expect(active).toHaveAttribute('aria-current', 'step')
    expect(active).toHaveClass('stage-pill--active')
    expect(active).not.toHaveClass('stage-pill--completed')

    expect(screen.getByRole('button', { name: '1. היכרות' })).toHaveClass('stage-pill--completed')
    expect(screen.getByRole('button', { name: '4. אפיון' })).toHaveClass('stage-pill--completed')
    expect(screen.getByRole('button', { name: '3. תהליך עסקי' })).not.toHaveClass(
      'stage-pill--completed',
    )
    expect(screen.getByRole('button', { name: '1. היכרות' })).not.toHaveAttribute('aria-current')
  })

  it('calls onStageChange with the clicked stage number', () => {
    const { onStageChange } = renderNav()
    fireEvent.click(screen.getByRole('button', { name: '5. מסירה' }))
    expect(onStageChange).toHaveBeenCalledWith(5)
  })
})
