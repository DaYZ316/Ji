export function TrashIcon({
  className,
  lidClassName,
  bodyClassName,
}: {
  className?: string
  lidClassName?: string
  bodyClassName?: string
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path className={lidClassName} d="M5 7h14M10 7V5h4v2" />
      <path className={bodyClassName} d="M7 7l1 12h8l1-12" />
      <path d="M10.5 11v5M13.5 11v5" />
    </svg>
  )
}
