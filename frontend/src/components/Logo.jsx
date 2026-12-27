export default function Logo({ size = 32, className = '', inverted = false }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        width="32"
        height="32"
        rx="8"
        className={inverted ? 'fill-white/15' : 'fill-[#26344B] dark:fill-slate-800'}
      />
      <circle
        cx="16"
        cy="16"
        r="9.5"
        stroke="#FFFFFF"
        strokeWidth="1.75"
      />
      <ellipse
        cx="16"
        cy="16"
        rx="9.5"
        ry="4.2"
        transform="rotate(-24 16 16)"
        stroke="#93C5FD"
        strokeWidth="1.5"
      />
      <ellipse
        cx="16"
        cy="16"
        rx="9.5"
        ry="4.2"
        transform="rotate(24 16 16)"
        stroke="#FFFFFF"
        strokeWidth="1.5"
        strokeOpacity="0.85"
      />
      <circle cx="16" cy="16" r="2" fill="#FFFFFF" />
      <circle cx="24" cy="12.5" r="1.4" fill="#93C5FD" />
      <circle cx="8" cy="19.5" r="1.4" fill="#93C5FD" />
    </svg>
  );
}

