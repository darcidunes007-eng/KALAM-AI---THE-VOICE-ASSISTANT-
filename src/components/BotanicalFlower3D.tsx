interface BotanicalFlower3DProps {
  reducedMotion?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function BotanicalFlower3D({ reducedMotion = false, size = 'lg' }: BotanicalFlower3DProps) {
  const outerPetals = Array.from({ length: 12 }, (_, idx) => idx * 30);
  const innerPetals = Array.from({ length: 8 }, (_, idx) => idx * 45 + 22.5);
  const dimClass =
    size === 'sm' ? 'h-32 w-32' : size === 'md' ? 'h-56 w-56' : 'h-72 w-72 sm:h-88 sm:w-88';

  return (
    <div
      className={`relative flex items-center justify-center select-none ${dimClass}`}
      aria-hidden="true"
      style={{ perspective: '900px' }}
    >
      {/* Ambient champagne gold halo */}
      <div className="absolute inset-2 rounded-full bg-[radial-gradient(circle,rgba(212,175,55,0.22)_0%,rgba(212,175,55,0.06)_48%,transparent_72%)]" />

      {/* 3D Botanical Lotus Geometry */}
      <svg
        viewBox="0 0 320 320"
        className={`relative h-full w-full ${
          reducedMotion ? '' : 'animate-[spin_48s_linear_infinite]'
        }`}
      >
        <defs>
          <linearGradient id="kalamPetalOuter" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F5DE93" stopOpacity="0.88" />
            <stop offset="50%" stopColor="#C89F37" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#261D0B" stopOpacity="0.9" />
          </linearGradient>
          <linearGradient id="kalamPetalInner" x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stopColor="#FFF2C6" stopOpacity="0.95" />
            <stop offset="55%" stopColor="#D4AF37" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#1A1407" stopOpacity="0.95" />
          </linearGradient>
          <radialGradient id="kalamFlowerCore" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFF7DC" />
            <stop offset="45%" stopColor="#E6C260" />
            <stop offset="100%" stopColor="#85631E" />
          </radialGradient>
        </defs>

        {/* Outer ring */}
        <circle
          cx="160"
          cy="160"
          r="134"
          fill="none"
          stroke="#D4AF37"
          strokeOpacity="0.22"
          strokeWidth="0.75"
          strokeDasharray="3 6"
        />

        {/* Outer 12 botanical petals */}
        <g transform="translate(160,160)">
          {outerPetals.map((deg) => (
            <g key={`outer-${deg}`} transform={`rotate(${deg})`}>
              <path
                d="M0,-12 C18,-48 22,-96 0,-128 C-22,-96 -18,-48 0,-12 Z"
                fill="url(#kalamPetalOuter)"
                stroke="#F2D785"
                strokeOpacity="0.45"
                strokeWidth="0.9"
              />
              <line
                x1="0"
                y1="-18"
                x2="0"
                y2="-114"
                stroke="#FFF0BE"
                strokeOpacity="0.32"
                strokeWidth="0.65"
              />
            </g>
          ))}
        </g>

        {/* Inner 8 sculpted petals */}
        <g transform="translate(160,160)">
          {innerPetals.map((deg) => (
            <g key={`inner-${deg}`} transform={`rotate(${deg})`}>
              <path
                d="M0,-8 C15,-34 17,-68 0,-92 C-17,-68 -15,-34 0,-8 Z"
                fill="url(#kalamPetalInner)"
                stroke="#FFEAA3"
                strokeOpacity="0.6"
                strokeWidth="1"
              />
            </g>
          ))}
        </g>

        {/* Central golden stamen ring */}
        <circle cx="160" cy="160" r="24" fill="url(#kalamFlowerCore)" stroke="#FFF5D4" strokeWidth="1.2" />
        <circle cx="160" cy="160" r="11" fill="#0B0A08" stroke="#E8C975" strokeWidth="1" />
        <circle cx="160" cy="160" r="4" fill="#F5DE93" />
      </svg>
    </div>
  );
}
