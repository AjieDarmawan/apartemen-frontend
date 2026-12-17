// Ilustrasi hero login: satu putaran sewa unit (tamu datang, ambil kunci, naik lift, unit terisi).
// Gerakannya di globals.css bagian "login scene"; tanpa animasi, gambar diam = unit masih disewakan.
const FLOORS = 5;
const FLOOR_H = 48;
const TOP = 62;
const COLS = [262, 298, 374, 410];
const TARGET = { floor: 1, col: 3 };
const LIT = new Set(['0-0', '0-2', '1-1', '2-0', '2-2', '2-3', '3-1', '4-0', '4-2', '4-3']);
const TWINKLE = new Set(['0-2', '2-0', '3-1', '4-3']);

function SideTower({ x, y, cols, rows, lit, delay }: { x: number; y: number; cols: number; rows: number; lit: number[]; delay: string }) {
  return (
    <g className="ls-rise" style={{ animationDelay: delay }}>
      <rect x={x} y={y} width={cols * 22 + 10} height={350 - y} rx="5" fill="#15734a" />
      {Array.from({ length: cols * rows }, (_, i) => (
        <rect key={i} x={x + 10 + (i % cols) * 22} y={y + 14 + Math.floor(i / cols) * 25} width="12" height="14" rx="2"
          fill={lit.includes(i) ? '#ffd27a' : '#0d4f30'} className={lit.includes(i) && i % 2 ? 'ls-twinkle' : undefined} style={{ animationDelay: `${i * 0.7}s` }} />
      ))}
    </g>
  );
}

function Tree({ x, s = 1 }: { x: number; s?: number }) {
  return (
    <g transform={`translate(${x} 350) scale(${s})`}>
      <path d="M0 0V-22" stroke="#0a3520" strokeWidth="4" />
      <g className="ls-sway"><circle cy="-32" r="15" fill="#2aa267" /><circle cx="-9" cy="-23" r="10" fill="#238a57" /><circle cx="9" cy="-24" r="10" fill="#1f7d4e" /></g>
    </g>
  );
}

export function RentalScene() {
  const ty = TOP + TARGET.floor * FLOOR_H;
  const tx = COLS[TARGET.col];
  return (
    <svg className="lscene" viewBox="0 0 640 380" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">
      <circle cx="560" cy="58" r="44" fill="#ffaf1b" opacity=".1" /><circle cx="560" cy="58" r="24" fill="#ffd27a" />
      <g fill="#fff">
        <path className="ls-cloud" opacity=".13" d="M60 92a14 14 0 0 1 4-27 20 20 0 0 1 38-5 16 16 0 0 1 22 32z" />
        <path className="ls-cloud slow" opacity=".1" d="M500 122a11 11 0 0 1 3-21 16 16 0 0 1 30-4 13 13 0 0 1 18 25z" />
      </g>
      <path fill="#0f5c39" d="M-900 380V250h70v-50h60v80h80v-60h70v40h90v-70h60v90h80v-50h70v30h80v-60h60v50h70v-70h56v60h64v-40h60v70h90v-90h60v60h80v-40h70v50h90v-70h70v80h80v-50h900v180z" />

      <SideTower x={120} y={178} cols={4} rows={6} lit={[1, 4, 7, 10, 13, 19, 22]} delay=".05s" />
      <SideTower x={486} y={204} cols={4} rows={5} lit={[0, 3, 5, 9, 14, 16]} delay=".12s" />

      {/* Gedung utama, dibangun lantai demi lantai dari bawah */}
      <g className="ls-rise">
        <rect x="244" y="302" width="212" height="48" fill="#e9f5ee" />
        <rect x="296" y="308" width="108" height="42" rx="3" fill="#0b3a23" />
        <rect x="296" y="308" width="108" height="42" rx="3" fill="#ffd27a" opacity=".35" />
        <rect x="256" y="314" width="28" height="22" rx="3" fill="#9fd4b7" /><rect x="416" y="314" width="28" height="22" rx="3" fill="#9fd4b7" />
      </g>
      {Array.from({ length: FLOORS }, (_, f) => (
        <g key={f} className="ls-rise" style={{ animationDelay: `${(FLOORS - f) * 0.09}s` }}>
          <rect x="250" y={TOP + f * FLOOR_H} width="200" height={FLOOR_H} fill={f % 2 ? '#f6fbf8' : '#e9f5ee'} />
          <rect x="334" y={TOP + f * FLOOR_H} width="32" height={FLOOR_H} fill="#0d4f30" />
          {COLS.map((x, c) => {
            const id = `${f}-${c}`;
            return (
              <g key={id}>
                <rect x={x} y={TOP + f * FLOOR_H + 9} width="28" height="27" rx="3" fill={LIT.has(id) ? '#ffc759' : '#2c6b4c'} className={TWINKLE.has(id) ? 'ls-twinkle' : undefined} style={{ animationDelay: `${f * 1.3 + c}s` }} />
                <path d={`M${x + 14} ${TOP + f * FLOOR_H + 9}v27`} stroke="#fff" strokeOpacity=".45" strokeWidth="1.5" />
                <rect x={x - 2} y={TOP + f * FLOOR_H + 36} width="32" height="4" rx="1.5" fill="#9fd4b7" />
              </g>
            );
          })}
        </g>
      ))}
      <g className="ls-rise" style={{ animationDelay: '.55s' }}>
        <rect x="244" y="54" width="212" height="9" rx="3" fill="#ffaf1b" /><rect x="326" y="38" width="48" height="16" rx="3" fill="#cfe8da" />
        <path d="M350 38V16" stroke="#cfe8da" strokeWidth="2.5" /><circle className="ls-beacon" cx="350" cy="15" r="3.5" fill="#ffaf1b" />
      </g>

      {/* Lift */}
      <g className="ls-in"><g className="ls-lift">
        <rect x="337" y="309" width="26" height="39" rx="3" fill="#ffaf1b" /><rect x="340" y="313" width="20" height="32" rx="2" fill="#fff3d6" />
        <g className="ls-rider" fill="#0f673c"><circle cx="350" cy="322" r="4.5" /><path d="M343 345v-11a7 7 0 0 1 14 0v11z" /></g>
      </g></g>

      {/* Pintu lobi dan kanopi */}
      <g className="ls-in">
        <g fill="#bfe6d0" fillOpacity=".55" stroke="#e9f5ee" strokeWidth="1.5"><rect className="ls-door l" x="326" y="311" width="24" height="39" /><rect className="ls-door r" x="350" y="311" width="24" height="39" /></g>
        <rect x="288" y="301" width="124" height="7" rx="3" fill="#ffaf1b" />
      </g>

      {/* Unit yang disewakan */}
      <g className="ls-in">
        <g className="ls-home"><rect x={tx - 5} y={ty + 4} width="38" height="37" rx="7" fill="#ffaf1b" opacity=".35" /><rect x={tx} y={ty + 9} width="28" height="27" rx="3" fill="#ffc759" />
          <g fill="#0f673c"><circle cx={tx + 14} cy={ty + 20} r="4" /><path d={`M${tx + 7.5} ${ty + 36}v-5a6.5 6.5 0 0 1 13 0v5z`} /></g></g>
        <rect className="ls-ring" x={tx - 3} y={ty + 6} width="34" height="33" rx="5" fill="none" stroke="#ffaf1b" strokeWidth="2.5" />
        <path d={`M${tx + 32} ${ty + 22}H478`} stroke="#ffaf1b" strokeWidth="2" strokeDasharray="3 4" />
        <g fontSize="12" fontWeight="700" textAnchor="middle">
          <g className="ls-tag-free"><rect x="478" y={ty + 8} width="98" height="28" rx="14" fill="#ffaf1b" /><text x="527" y={ty + 26.5} fill="#0b3a23">Disewakan</text></g>
          <g className="ls-tag-done"><rect x="478" y={ty + 8} width="98" height="28" rx="14" fill="#fff" /><path d={`M494 ${ty + 22}l4 4 7-8`} fill="none" stroke="#20945c" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /><text x="534" y={ty + 26.5} fill="#0f673c">Terisi</text></g>
        </g>
      </g>

      <rect x="-900" y="350" width="2440" height="400" fill="#072917" /><rect x="-900" y="350" width="2440" height="4" fill="#1a7a4c" />
      <Tree x={84} s={1.15} /><Tree x={232} s={.8} /><Tree x={470} /><Tree x={606} s={1.2} />

      {/* Kunci diserahkan */}
      <g className="ls-key"><circle cx="350" cy="274" r="17" fill="#fff" /><g fill="none" stroke="#e08f00" strokeWidth="3" strokeLinecap="round"><circle cx="344" cy="274" r="4.5" /><path d="M349 274h11m-3 0v4.5" /></g></g>

      {/* Tamu dengan koper */}
      <g className="ls-guest"><g className="ls-bob">
        <path d="M-5-21l-8 6v4" fill="none" stroke="#ffd9b8" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="-20" y="-13" width="12" height="12" rx="2" fill="#ffaf1b" /><path d="M-16-13v12m4-12v12" stroke="#b87400" /><circle cx="-17" cy="0" r="1.5" fill="#fff" /><circle cx="-11" cy="0" r="1.5" fill="#fff" />
        <g stroke="#9fd4b7" strokeWidth="4" strokeLinecap="round"><path className="ls-leg" d="M0-13V-1" /><path className="ls-leg b" d="M0-13V-1" /></g>
        <rect x="-6" y="-28" width="12" height="17" rx="5" fill="#fff" /><circle cy="-34" r="5.5" fill="#ffd9b8" /><path d="M-5.5-34a5.5 5.5 0 0 1 10-3q-5 0-6 2t-4 1z" fill="#072917" />
      </g></g>
    </svg>
  );
}
