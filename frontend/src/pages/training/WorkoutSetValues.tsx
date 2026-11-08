import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { RecordType } from '@/shared/exercises/catalog'
import { Button } from '@/shared/ui/Button'
import type { Values } from './api'
import { ValuesFields, ValuesText } from './ValuesFields'
import styles from './WorkoutPage.module.css'

export function WorkoutSetValues({
  type,
  value,
  onChange,
  disabled,
}: {
  type: RecordType
  value: Values
  onChange: (value: Values) => void
  disabled: boolean
}) {
  const { t } = useTranslation('training')
  const [editing, setEditing] = useState(false)
  const editorId = useId()
  const editor = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (editing) editor.current?.querySelector<HTMLInputElement>('input:not(:disabled)')?.focus()
  }, [editing])
  return (
    <>
      <div className={styles.actualReadout}>
        <strong>
          <ValuesText type={type} value={value} />
        </strong>
        <Button
          className={styles.editValuesButton}
          motion="rise"
          disabled={disabled}
          aria-expanded={editing}
          aria-controls={editorId}
          onClick={() => {
            if (editing && editor.current?.closest('form')?.reportValidity() === false) return
            setEditing(!editing)
          }}
        >
          {t(($) => (editing ? $.setValues.close : $.setValues.edit))}
        </Button>
      </div>
      <div
        id={editorId}
        ref={editor}
        className={styles.actualEditor}
        hidden={!editing}
        inert={!editing}
      >
        <div className={styles.actualEditorFields}>
          <ValuesFields
            type={type}
            value={value}
            onChange={onChange}
            disabled={disabled || !editing}
          />
        </div>
      </div>
    </>
  )
}
