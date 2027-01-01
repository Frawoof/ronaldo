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

export const MinusIcon = (props: IconProps) => (
  <BaseIcon {...props}>
    <path d="M5 12h14" />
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

export const PinIcon = (props: IconProps) => (
  <BaseIcon {...props}>
    <path d="M9 4h6l-1 6 3 3v2H7v-2l3-3-1-6zM12 15v5" />
  </BaseIcon>
)

export const GripIcon = (props: IconProps) => (
  <BaseIcon {...props} strokeWidth={3}>
    <path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" />
  </BaseIcon>
)

export const NoteIcon = (props: IconProps) => (
  <BaseIcon {...props}>
    <path d="M5 4h14v10l-6 6H5V4zM19 14h-6v6M9 9h6M9 13h2" />
  </BaseIcon>
)

export const SearchIcon = (props: IconProps) => (
  <BaseIcon {...props}>
    <path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l4 4" />
  </BaseIcon>
)

export const BackIcon = (props: IconProps) => (
  <BaseIcon {...props}>
    <path d="M15 5l-7 7 7 7" />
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

export const PaperclipIcon = (props: IconProps) => (
  <BaseIcon {...props}>
    <path d="M20 11.5l-8.2 8.2a5 5 0 0 1-7-7l8.5-8.6a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.6a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8" />
  </BaseIcon>
)

export const FlameIcon = (props: IconProps) => (
  <BaseIcon {...props}>
    <path d="M12 3c1 3.5 5.5 5.5 5.5 10.5a5.5 5.5 0 0 1-11 0c0-2 .8-3.4 2-4.5.3 1.5 1 2.3 1.8 2.5C10 9 10.5 5.5 12 3z" />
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

export const RepeatIcon = (props: IconProps) => (
  <BaseIcon {...props}>
    <path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3" />
  </BaseIcon>
)

export const SettingsIcon = (props: IconProps) => (
  <BaseIcon {...props}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </BaseIcon>
)

export const FlagIcon = (props: IconProps) => (
  <BaseIcon {...props}>
    <path d="M4 22V4M4 4h13l-2 4 2 4H4" />
  </BaseIcon>
)

export const BellIcon = (props: IconProps) => (
  <BaseIcon {...props}>
    <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0" />
  </BaseIcon>
)

export const ChevronDownIcon = (props: IconProps) => (
  <BaseIcon {...props}>
    <path d="M6 9l6 6 6-6" />
  </BaseIcon>
)

export const TodayIcon = (props: IconProps) => (
  <BaseIcon {...props}>
    <rect x="3" y="4" width="18" height="17" rx="3" />
    <path d="M8 2v4M16 2v4M3 10h18" />
    <circle cx="12" cy="15.5" r="2" fill="currentColor" stroke="none" />
  </BaseIcon>
)

export const WeekIcon = (props: IconProps) => (
  <BaseIcon {...props}>
    <rect x="3" y="4" width="18" height="17" rx="3" />
    <path d="M8 2v4M16 2v4M3 10h18M7 14h2M11 14h2M15 14h2M7 17.5h2M11 17.5h2" />
  </BaseIcon>
)

export const ListIcon = (props: IconProps) => (
  <BaseIcon {...props}>
    <path d="M9 6h11M9 12h11M9 18h11" />
    <circle cx="4.5" cy="6" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="4.5" cy="12" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="4.5" cy="18" r="1.2" fill="currentColor" stroke="none" />
  </BaseIcon>
)

export const ChartIcon = (props: IconProps) => (
  <BaseIcon {...props}>
    <path d="M4 20V10M10 20V4M16 20v-7M21 20H3" />
  </BaseIcon>
)

export const VolumeOnIcon = (props: IconProps) => (
  <BaseIcon {...props}>
    <path d="M4 9v6h4l5 4V5L8 9H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" />
  </BaseIcon>
)

export const VolumeOffIcon = (props: IconProps) => (
  <BaseIcon {...props}>
    <path d="M4 9v6h4l5 4V5L8 9H4zM17 9l5 5M22 9l-5 5" />
  </BaseIcon>
)

export const ExamIcon = (props: IconProps) => (
  <BaseIcon {...props}>
    <rect x="5" y="3" width="14" height="18" rx="2" />
    <path d="M9 3v2h6V3M8.5 11l2 2 4-4M8.5 17h7" />
  </BaseIcon>
)
