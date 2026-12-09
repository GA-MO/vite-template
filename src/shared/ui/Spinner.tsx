export function Spinner() {
  return (
    <svg
      aria-hidden
      viewBox='0 0 16 16'
      className='size-4 shrink-0 motion-safe:animate-spin'
      fill='none'
      stroke='currentColor'
      strokeWidth='2'
    >
      <circle cx='8' cy='8' r='6' className='opacity-25' />
      <path d='M14 8a6 6 0 0 0-6-6' strokeLinecap='round' />
    </svg>
  )
}
