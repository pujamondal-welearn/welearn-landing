import { COPY } from '../config/copy'

export function Logo({ className = '' }: { className?: string }) {
  return <img src="/brand/logo.png" width={262} height={49} alt={COPY.logoAlt} className={`h-auto w-28 sm:w-32 ${className}`} />
}
