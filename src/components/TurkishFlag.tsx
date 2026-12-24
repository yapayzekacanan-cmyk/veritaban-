import React from 'react';

function buildStarPoints(cx: number, cy: number, outerR: number, innerR: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI / 180) * (180 + i * 36);
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`);
  }
  return pts.join(' ');
}

const STAR_POINTS = buildStarPoints(175, 100, 25, 9.55);
const SLICES = 26;

export const TurkishFlag: React.FC = () => {
  const widthPct = 100 / SLICES;

  return (
    <div className="flag-wrap" role="img" aria-label="Dalgalanan Türk Bayrağı">
      <div className="flag-pole">
        <div className="flag-finial" />
        <div className="flag-shaft" />
      </div>
      <div className="flag-canvas">
        <div className="flag-slices">
          {Array.from({ length: SLICES }).map((_, i) => {
            const progress = i / (SLICES - 1);
            const amp = (0.4 + Math.pow(progress, 1.15) * 5.2).toFixed(2);
            const delay = (-i * 0.12).toFixed(3);
            const light = (1 + progress * 0.08).toFixed(3);
            const shadeDark = (Math.max(0, Math.sin(i * 0.52)) * 0.08 * progress).toFixed(3);
            const shadeLight = (Math.max(0, -Math.sin(i * 0.52)) * 0.07 * progress).toFixed(3);
            return (
              <div
                key={i}
                className="flag-slice"
                style={
                  {
                    width: `calc(${widthPct}% + 1px)`,
                    marginRight: i === SLICES - 1 ? 0 : '-1px',
                    animationDelay: `${delay}s`,
                    '--wave-amp': `-${amp}px`,
                    '--wave-light': light,
                  } as React.CSSProperties
                }
              >
                <div
                  className="flag-slice-inner"
                  style={{ width: `${SLICES * 100}%`, left: `${-i * 100}%` }}
                >
                  <svg
                    viewBox="0 0 300 200"
                    width="100%"
                    height="100%"
                    className="block"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <rect width="300" height="200" fill="#E30A17" />
                    <circle cx="100" cy="100" r="50" fill="#FFFFFF" />
                    <circle cx="112.5" cy="100" r="40" fill="#E30A17" />
                    <polygon points={STAR_POINTS} fill="#FFFFFF" />
                  </svg>
                </div>
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background: `linear-gradient(90deg, rgba(0,0,0,${shadeDark}), rgba(255,255,255,${shadeLight}))`,
                  }}
                />
              </div>
            );
          })}
        </div>
        <div className="flag-sheen-wrap">
          <div className="flag-sheen" />
        </div>
      </div>
    </div>
  );
};
