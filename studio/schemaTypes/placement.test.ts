import {describe, expect, it} from 'vitest'
import {disciplinesShowing, toggleDiscipline} from './placement'

const project = ['fashion', 'editorial', 'graphic']

describe('disciplinesShowing', () => {
  it('is all of the Project’s Disciplines when none is chosen', () => {
    expect(disciplinesShowing(undefined, project)).toEqual(project)
    expect(disciplinesShowing([], project)).toEqual(project)
  })

  it('is the chosen ones, ignoring any the Project no longer has', () => {
    expect(disciplinesShowing(['editorial', 'music'], project)).toEqual(['editorial'])
    expect(disciplinesShowing(['music'], project)).toEqual(project)
  })
})

describe('toggleDiscipline', () => {
  it('starts from all of them', () => {
    expect(toggleDiscipline('graphic', undefined, project)).toEqual(['fashion', 'editorial'])
  })

  it('stores nothing once all are ticked again', () => {
    expect(toggleDiscipline('graphic', ['fashion', 'editorial'], project)).toBeUndefined()
  })
})
