import { CopyIcon } from '@/shared/ui/CopyIcon'
import { CloseIcon } from '@/shared/ui/CloseIcon'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { QuotaIcon } from './QuotaIcon'

export type JioAction =
  | 'history'
  | 'new'
  | 'expand'
  | 'collapse'
  | 'close'
  | 'back'
  | 'chevronLeft'
  | 'send'
  | 'stop'
  | 'copy'
  | 'check'
  | 'down'
  | 'external'
  | 'question'
  | 'like'
  | 'dislike'
  | 'quota'
  | 'image'

const paths: Record<Exclude<JioAction, 'stop' | 'copy' | 'close' | 'quota'>, string> = {
  history: 'M4 9a8.5 8.5 0 1 1-.3 5M4 4v5h5M12 7v5l3 2',
  new: 'M14 4H7a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-7M19 2v6M16 5h6',
  expand: 'M9 4H4v5M15 4h5v5M20 15v5h-5M4 15v5h5',
  collapse: 'M4 9h5V4M20 9h-5V4M15 20v-5h5M9 20v-5H4',
  back: 'M19 12H5m6-6-6 6 6 6',
  chevronLeft: 'm15 6-6 6 6 6',
  send: 'M12 18.25V5.75m-5.25 5.25L12 5.75l5.25 5.25',
  check: 'm5 12 4 4L19 6',
  down: 'M12 4v16m-6-6 6 6 6-6',
  like: 'M7.5 10H4v10h3.5V10Zm0 0 5-7a2 2 0 0 1 2 2v4h4a2 2 0 0 1 2 2.4l-1.2 6A3.25 3.25 0 0 1 16.1 20H7.5',
  dislike:
    'M7.5 14H4V4h3.5v10Zm0 0 5 7a2 2 0 0 0 2-2v-4h4a2 2 0 0 0 2-2.4l-1.2-6A3.25 3.25 0 0 0 16.1 4H7.5',
  external: 'M7 17 18 6M7 6h11v11',
  question:
    'M8 3.75h8A4.25 4.25 0 0 1 20.25 8v7A4.25 4.25 0 0 1 16 19.25H9l-4.75 2V8A4.25 4.25 0 0 1 8 3.75ZM9.75 9a2.25 2.25 0 1 1 3.6 1.8c-.85.6-1.35.95-1.35 2.2M12 16h.01',
  image:
    'M4.5 5.5A1.5 1.5 0 0 1 6 4h12a1.5 1.5 0 0 1 1.5 1.5v13A1.5 1.5 0 0 1 18 20H6a1.5 1.5 0 0 1-1.5-1.5v-13ZM4.5 16l4.4-4.4a1.2 1.2 0 0 1 1.7 0l3 3 2.2-2.2a1.2 1.2 0 0 1 1.7 0L19.5 14M9 8.75a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Z',
}

export function JioActionIcon({ name }: { name: JioAction }) {
  if (name === 'copy') return <CopyIcon />
  if (name === 'close') return <CloseIcon />
  if (name === 'quota') return <QuotaIcon />
  if (
    name === 'back' ||
    name === 'chevronLeft' ||
    name === 'send' ||
    name === 'down' ||
    name === 'external'
  ) {
    return (
      <ArrowIcon
        direction={
          name === 'send'
            ? 'up'
            : name === 'down'
              ? 'down'
              : name === 'external'
                ? 'up-right'
                : 'left'
        }
        strokeWidth={name === 'send' ? '2.5' : '1.7'}
      >
        <path d={paths[name]} />
      </ArrowIcon>
    )
  }
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {name === 'stop' ? (
        <rect x="6.5" y="6.5" width="11" height="11" rx="2.5" fill="currentColor" stroke="none" />
      ) : (
        <path d={paths[name]} />
      )}
    </svg>
  )
}
