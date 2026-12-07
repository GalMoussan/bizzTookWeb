import { createDefaultActorNames, generateSwimlaneGridXml } from '../../../src/lib/bpmn-templates.js'

describe('bpmn-templates', () => {
  it('extends defaults with numbered channels and truncates', () => {
    expect(createDefaultActorNames(6)).toEqual(['לקוח', 'נייד', 'שירות', 'GPT', 'ערוץ 5', 'ערוץ 6'])
    expect(createDefaultActorNames(2)).toEqual(['לקוח', 'נייד'])
  })

  it('escapes names, caps at 8 actors and falls back to a default process name', () => {
    const xml = generateSwimlaneGridXml({ processName: '', actorNames: Array.from({ length: 10 }, (_, i) => `a"<${i}`) })
    expect(xml).toContain('name="תהליך עסקי"')
    expect(xml).toContain('name="a&quot;&lt;0"')
    expect(xml).toContain('ActorLane_8')
    expect(xml).not.toContain('ActorLane_9')
  })
})
