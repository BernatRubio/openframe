import {expect, it} from 'vitest'
import {groupByRole} from './credits.ts'

it('joins only consecutive credits with the same role', () => {
  const credits = [
    {role: 'MUAH', name: 'A'},
    {role: 'MUAH', name: 'B'},
    {role: 'styling', name: 'C'},
    {role: 'MUAH', name: 'D'},
  ]
  expect(groupByRole(credits)).toEqual([
    {role: 'MUAH', names: ['A', 'B']},
    {role: 'styling', names: ['C']},
    {role: 'MUAH', names: ['D']},
  ])
})
