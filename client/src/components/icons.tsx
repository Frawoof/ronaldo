// Icon SVG nhỏ dùng trong app (nét vẽ theo màu chữ hiện tại).

import type { SVGProps } from 'react'


type IconProps = SVGProps<SVGSVGElement>


function BaseIcon({ children, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  )
}


export const PlusIcon = (props: IconProps) => (
  <BaseIcon {...props}>
    <path d="M12 5v14M5 12h14" />
  </BaseIcon>
)

export const CheckIcon = (props: IconProps) => (
  <BaseIcon {...props}>
    <path d="M5 12l5 5L20 7" />
  </BaseIcon>
)

export const PencilIcon = (props: IconProps) => (
  <BaseIcon {...props}>
    <path d="M4 20h4L19 9l-4-4L4 16v4z" />
  </BaseIcon>
)

export const TrashIcon = (props: IconProps) => (
  <BaseIcon {...props}>
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
  </BaseIcon>
)

export const RestoreIcon = (props: IconProps) => (
  <BaseIcon {...props}>
    <path d="M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4" />
  </BaseIcon>
)

export const LinkIcon = (props: IconProps) => (
  <BaseIcon {...props}>
    <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
  </BaseIcon>
)

export const SunIcon = (props: IconProps) => (
  <BaseIcon {...props}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </BaseIcon>
)

export const MoonIcon = (props: IconProps) => (
  <BaseIcon {...props}>
    <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" />
  </BaseIcon>
)

export const CloseIcon = (props: IconProps) => (
  <BaseIcon {...props}>
    <path d="M6 6l12 12M18 6L6 18" />
  </BaseIcon>
)

export const VideoIcon = (props: IconProps) => (
  <BaseIcon {...props}>
    <rect x="3" y="6" width="13" height="12" rx="2" />
    <path d="M16 10l5-3v10l-5-3" />
  </BaseIcon>
)
