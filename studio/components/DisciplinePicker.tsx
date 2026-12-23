import {ChevronDownIcon} from '@sanity/icons/ChevronDown'
import type {ComponentProps} from 'react'
import {Button} from '@sanity/ui'
import {Menu, MenuButton, MenuItem} from '@sanity/ui/menu'
import {disciplinesShowing, toggleDiscipline} from '../schemaTypes/placement'

export type Option = {id: string; name: string}

/** A button that opens the Project's Disciplines as checkboxes. */
export function DisciplinePicker({
  id,
  options,
  chosen,
  disabled,
  onChange,
}: {
  id: string
  options: Option[]
  chosen: string[] | undefined
  disabled?: boolean
  onChange: (chosen: string[] | undefined) => void
}) {
  const ids = options.map((option) => option.id)
  const showing = disciplinesShowing(chosen, ids)

  return (
    <MenuButton
      id={id}
      button={
        <Button
          mode="ghost"
          width="fill"
          justify="space-between"
          iconRight={ChevronDownIcon}
          disabled={disabled}
          text={
            showing.length === ids.length
              ? 'All of the Project’s Disciplines'
              : options
                  .filter((option) => showing.includes(option.id))
                  .map((option) => option.name)
                  .join(', ')
          }
        />
      }
      menu={
        <StayOpenMenu>
          {options.map((option) => {
            const checked = showing.includes(option.id)
            return (
              <MenuItem
                key={option.id}
                role="menuitemcheckbox"
                aria-checked={checked}
                icon={<Tick checked={checked} />}
                text={option.name}
                // Showing in none is what the "Show in Discipline section" toggle is for.
                disabled={checked && showing.length === 1}
                onClick={() => onChange(toggleDiscipline(option.id, chosen, ids))}
              />
            )
          })}
        </StayOpenMenu>
      }
      popover={{portal: true, placement: 'bottom-start'}}
    />
  )
}

/** MenuButton closes its menu through `onItemClick`. Without it the Designer can tick several at once. */
function StayOpenMenu(props: ComponentProps<typeof Menu>) {
  return <Menu {...props} onItemClick={undefined} />
}

/** Only looks like a checkbox: the menu item around it is the control. */
function Tick({checked}: {checked: boolean}) {
  return (
    <svg width={15} height={15} viewBox="0 0 15 15" fill="none" stroke="currentColor" aria-hidden>
      <rect x={0.5} y={0.5} width={14} height={14} rx={2} />
      {checked && <path d="M3.5 7.5l3 3 5-6" strokeWidth={1.5} />}
    </svg>
  )
}
