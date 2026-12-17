import React from 'react';

/** Colours stay dark enough for white text at every hour. */
const SKY = {
  dawn: { from: '#1e3a5f', to: '#9a4a2f', lamp: '#fdba74' },
  day: { from: '#075985', to: '#0f766e', lamp: '#fde68a' },
  dusk: { from: '#312e81', to: '#9f3a2b', lamp: '#fbbf24' },
  night: { from: '#0b1220', to: '#134e4a', lamp: '#fde68a' },
};

function moment() {
  const dhaka = new Date(Date.now() + 6 * 3_600_000);
  const hour = dhaka.getUTCHours();
  const month = dhaka.getUTCMonth() + 1;
  return {
    sky: hour < 5 || hour >= 19 ? 'night' : hour < 8 ? 'dawn' : hour < 16 ? 'day' : 'dusk',
    season: month >= 6 && month <= 9 ? 'rain' : month === 12 || month <= 1 ? 'fog' : 'clear',
  } as const;
}

// x, width, height of each house on the street.
const HOUSES = [[0, 120, 92], [126, 86, 140], [218, 130, 74], [354, 96, 168], [456, 140, 108], [602, 84, 150], [692, 126, 88], [824, 100, 176], [930, 138, 100], [1074, 90, 144], [1170, 130, 82]];

/** A street that follows the hour and the season in Dhaka. Purely decorative. */
export const HeroScene: React.FC = () => {
  const [{ sky, season }] = React.useState(moment);
  const { from, to, lamp } = SKY[sky];
  const lit = sky !== 'day';
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true" data-sky={sky} style={{ background: `linear-gradient(to bottom, ${from}, ${to})` }}>
      <svg className="absolute inset-x-0 bottom-0 h-56 w-full" viewBox="0 0 1300 220" preserveAspectRatio="xMidYMax slice">
        {sky === 'night' ? <circle cx="1120" cy="34" r="16" fill="#f8fafc" opacity="0.85" /> : <circle cx={sky === 'day' ? 1080 : 210} cy={sky === 'day' ? 30 : 70} r="24" fill={lamp} opacity="0.55" />}
        <g fill="#020617" opacity="0.5">
          {HOUSES.map(([x, w, h]) => (
            <g key={x}>
              <rect x={x} y={220 - h} width={w} height={h} />
              <rect x={x - 3} y={217 - h} width={w + 6} height="5" />
              <rect x={x + w * 0.62} y={199 - h} width={w * 0.2} height="18" rx="3" />
            </g>
          ))}
        </g>
        {HOUSES.flatMap(([x, w, h], house) =>
          Array.from({ length: Math.floor((h - 16) / 30) }, (_, row) =>
            Array.from({ length: Math.floor((w - 12) / 28) }, (_, col) => (
              <rect key={`${x}-${row}-${col}`} x={x + 12 + col * 28} y={234 - h + row * 30} width="12" height="15" rx="1.5" fill={lamp} opacity={lit && (house * 7 + row * 5 + col * 3) % 4 !== 0 ? 0.75 : 0.12} />
            )),
          ),
        )}
      </svg>
      {season === 'rain' && <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'repeating-linear-gradient(105deg, transparent 0 22px, #fff 22px 23px, transparent 23px 41px)' }} />}
      {season === 'fog' && <div className="absolute inset-x-0 bottom-0 h-32" style={{ background: 'linear-gradient(to top, rgb(226 232 240 / 0.28), transparent)' }} />}
    </div>
  );
};
