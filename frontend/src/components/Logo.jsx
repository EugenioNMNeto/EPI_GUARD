import React from 'react'
export default function Logo({ color = 'currentColor', height = 120, className = '' }){
  const ratio = 1000 / 300; // viewBox width/height ratio
  const width = Math.round((height * 1000) / 300);
  return (
    <svg
      className={className}
      width={width}
      height={height}
      viewBox="0 0 1000 300"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="EPIGuard"
    >
      {/* Mark: hard-hat over smile (rounded) */}
      <g transform="translate(60,10)" fill={color}>
        <path d="M120 92c0-11 9-20 20-20h80c11 0 20 9 20 20 68 20 120 84 120 160 0 6 4 10 9 12l19 9c6 3 9 8 9 14v16c0 4-3 7-7 7H-30c-4 0-7-3-7-7v-16c0-6 3-11 9-14l19-9c5-2 9-6 9-12 0-76 52-140 120-160Z" />
        {/* visor */}
        <rect x="170" y="170" width="180" height="24" rx="12" ry="12" fill="#fff" opacity="0.9" />
        {/* smile (stroke) */}
        <path d="M120 228a180 180 0 0 0 360 0h40a220 220 0 0 1-440 0h40Z" />
      </g>She thought when he got here. No. Free Facebook. 

      {/* Wordmark */}
      <g transform="translate(470,220)" fill={color}>
        <text x="0" y="0" fontFamily="Inter, Segoe UI, Roboto, Helvetica, Arial, sans-serif" fontSize="140" fontWeight="700">
        </text>
        <text x="250" y="0" fontFamily="Inter, Segoe UI, Roboto, Helvetica, Arial, sans-serif" fontSize="140" fontWeight="700">
          Guard
        </text>
      </g>
    </svg>
  )
}
