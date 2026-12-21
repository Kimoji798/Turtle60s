import type { ReactNode, SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement> & { size?: number }

function StrokeIcon({
  size = 18,
  children,
  ...props
}: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  )
}

export function TurtleMark({
  size = 34,
  className,
}: {
  size?: number
  className?: string
}) {
  return (
    <img
      className={`brand-mark${className ? ` ${className}` : ''}`}
      src={`${import.meta.env.BASE_URL}icon.jpeg`}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      draggable={false}
    />
  )
}

export function RefreshIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M20 11a8 8 0 0 0-13.2-3.9L4 10" />
      <path d="M4 4v6h6" />
      <path d="M4 13a8 8 0 0 0 13.2 3.9L20 14" />
      <path d="M20 20v-6h-6" />
    </StrokeIcon>
  )
}

export function ArchiveIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M4.5 7.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2z" />
      <path d="M8 5.5V4.8A1.8 1.8 0 0 1 9.8 3h7.4A1.8 1.8 0 0 1 19 4.8v11.7" />
      <path d="M8.5 10.5h7M8.5 14h4.5" />
    </StrokeIcon>
  )
}

export function CopyIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <rect x="8.5" y="8.5" width="10.5" height="11.5" rx="2" />
      <path d="M15.5 8.5V6.8A1.8 1.8 0 0 0 13.7 5H6.8A1.8 1.8 0 0 0 5 6.8v9.8a1.8 1.8 0 0 0 1.8 1.8h2.2" />
    </StrokeIcon>
  )
}

export function ArrowUpRightIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M7 17L17 7M9 7h8v8" />
    </StrokeIcon>
  )
}

export function ChevronRightIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M9 5l7 7-7 7" />
    </StrokeIcon>
  )
}

export function CloseIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M6 6l12 12M18 6L6 18" />
    </StrokeIcon>
  )
}

export function ShareIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M12 15V4M8.5 7.5L12 4l3.5 3.5" />
      <path d="M7 11H5.8A1.8 1.8 0 0 0 4 12.8v5.4A1.8 1.8 0 0 0 5.8 20h12.4a1.8 1.8 0 0 0 1.8-1.8v-5.4a1.8 1.8 0 0 0-1.8-1.8H17" />
    </StrokeIcon>
  )
}

export function PlusSquareIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <rect x="4.5" y="4.5" width="15" height="15" rx="3" />
      <path d="M12 8.5v7M8.5 12h7" />
    </StrokeIcon>
  )
}

export function PageArrowIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M5 12h13M13 6.5l5.5 5.5L13 17.5" />
    </StrokeIcon>
  )
}

export function TodayIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <rect x="4" y="5" width="16" height="15" rx="3" />
      <path d="M8 3v4M16 3v4M4 10h16" />
      <path d="M8.2 14.3h.01M12 14.3h.01M15.8 14.3h.01M8.2 17.4h.01M12 17.4h.01" />
    </StrokeIcon>
  )
}

export function NewsIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M5 5.5h11.5A2.5 2.5 0 0 1 19 8v10.5H6.5A2.5 2.5 0 0 1 4 16V6.5a1 1 0 0 1 1-1z" />
      <path d="M7 9h6M7 12h6M7 15h3.5" />
    </StrokeIcon>
  )
}

export function SparkIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="m11 3.5 1.6 4.4L17 9.5l-4.4 1.6L11 15.5l-1.6-4.4L5 9.5l4.4-1.6L11 3.5z" />
      <path d="m18.3 14.2.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7 1.9-.7.7-1.9z" />
    </StrokeIcon>
  )
}

export function MoreIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <circle cx="5" cy="12" r="1.1" />
      <circle cx="12" cy="12" r="1.1" />
      <circle cx="19" cy="12" r="1.1" />
    </StrokeIcon>
  )
}

export function LifeIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <circle cx="12" cy="12" r="3.8" />
      <path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6" />
    </StrokeIcon>
  )
}

export function SunIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <circle cx="12" cy="12" r="3.8" />
      <path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6" />
    </StrokeIcon>
  )
}

export function MoonIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M20 15.2A8.3 8.3 0 0 1 8.8 4a8.4 8.4 0 1 0 11.2 11.2z" />
    </StrokeIcon>
  )
}
