import styles from './AddIcon.module.css'

export function AddIcon() {
  return (
    <span className={styles.icon} data-add-icon aria-hidden="true">
      <span>+</span>
      <span>+</span>
    </span>
  )
}
