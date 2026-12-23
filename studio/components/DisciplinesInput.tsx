import {Text} from '@sanity/ui'
import {useEffect, useState} from 'react'
import {set, unset, useClient, useFormValue, type InputProps} from 'sanity'
import {DisciplinePicker, type Option} from './DisciplinePicker'

type Ref = {_ref: string}

/** Chooses which of the Project's Disciplines show a piece of media. */
export function DisciplinesInput(
  props: Pick<InputProps, 'id' | 'readOnly' | 'onChange'> & {value?: unknown},
) {
  const {id, readOnly, onChange} = props
  const value = props.value as Ref[] | undefined
  const client = useClient({apiVersion: '2025-02-19'})
  const project = useFormValue(['disciplines']) as Partial<Ref>[] | undefined
  // A string, so the names are only fetched again when the Disciplines change.
  const ids = (project ?? []).flatMap(({_ref}) => _ref ?? []).join()
  const [options, setOptions] = useState<Option[]>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let current = true
    client
      .fetch<Option[]>(
        '*[_type == "discipline" && _id in $ids] | order(orderRank) {"id": _id, "name": coalesce(name, "Untitled")}',
        {ids: ids.split(',')},
      )
      .then(
        (found) => {
          if (!current) return
          setOptions(found)
          setFailed(false)
        },
        () => current && setFailed(true),
      )
    return () => {
      current = false
    }
  }, [client, ids])

  if (failed) {
    return (
      <Text size={1} muted>
        The Disciplines couldn’t be loaded. Reload the page to try again.
      </Text>
    )
  }

  return (
    <DisciplinePicker
      id={id}
      options={options ?? []}
      chosen={value?.map(({_ref}) => _ref)}
      disabled={readOnly || !options}
      onChange={(chosen) =>
        onChange(
          chosen ? set(chosen.map((_ref) => ({_key: _ref, _type: 'reference', _ref}))) : unset(),
        )
      }
    />
  )
}
