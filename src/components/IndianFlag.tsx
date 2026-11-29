export function IndianFlag({ className = 'w-48 h-32' }: { className?: string }) {
  // Exact 3:2 aspect ratio (900 x 600 viewBox) per Flag Code of India
  // Colors: India Saffron (#FF9933), White (#FFFFFF), India Green (#138808), Navy Blue (#000080)
  // Ashoka Chakra: 24 evenly spaced spokes centered at (450, 300)
  const spokes = Array.from({ length: 24 }, (_, i) => i * 15);

  return (
    <svg
      viewBox="0 0 900 600"
      className={className}
      role="img"
      aria-label="National Flag of India in 3:2 proportion with Saffron, White, India Green bands and 24-spoke Navy Blue Ashoka Chakra"
    >
      {/* Top band: India Saffron */}
      <rect x="0" y="0" width="900" height="200" fill="#FF9933" />
      {/* Middle band: White */}
      <rect x="0" y="200" width="900" height="200" fill="#FFFFFF" />
      {/* Bottom band: India Green */}
      <rect x="0" y="400" width="900" height="200" fill="#138808" />

      {/* Ashoka Chakra (diameter ~ 3/4 of white band height = 150, outer radius = 75) */}
      <g transform="translate(450, 300)">
        <circle cx="0" cy="0" r="75" fill="none" stroke="#000080" strokeWidth="5.5" />
        <circle cx="0" cy="0" r="14" fill="#000080" />
        {spokes.map((deg) => (
          <g key={deg} transform={`rotate(${deg})`}>
            <polygon points="0,-14 2.2,-42 0,-72 -2.2,-42" fill="#000080" />
            <circle cx="0" cy="-72" r="2.1" transform="rotate(7.5)" fill="#000080" />
          </g>
        ))}
      </g>
    </svg>
  );
}
