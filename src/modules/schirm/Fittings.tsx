/** Bronze corners of the wooden frame. Pure decoration. */
const rivet = (x: number, y: number, r: number) => <g key={`${x}-${y}`}><circle cx={x} cy={y} r={r} fill="url(#schirm-niete)" stroke="#2a1708" strokeWidth="1" /></g>;
export function Fittings() {
  return <>
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden><defs>
      <linearGradient id="schirm-bronze" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f0cf8a" /><stop offset=".35" stopColor="#a9763a" /><stop offset=".7" stopColor="#6f4720" /><stop offset="1" stopColor="#c99a55" /></linearGradient>
      <radialGradient id="schirm-niete" cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#ffe9b8" /><stop offset=".5" stopColor="#b98544" /><stop offset="1" stopColor="#4a2c12" /></radialGradient>
    </defs></svg>
    {['ol', 'or', 'ul', 'ur'].map((c) => <svg key={c} className={`beschlag ${c}`} viewBox="0 0 76 76" aria-hidden>
      <path d="M0 0H74L66 9C60 15 52 13 47 15C40 18 44 26 36 30C32 32 30 32 30 36C26 44 18 40 15 47C13 52 15 60 9 66L0 74Z" fill="url(#schirm-bronze)" stroke="#2a1708" strokeWidth="1.5" />
      <path d="M5 5H58M5 5V58M5 5L26 26" fill="none" stroke="#ffe3a6" strokeOpacity=".55" strokeWidth="1.3" />
      {[rivet(12, 12, 4.4), rivet(54, 7, 2.8), rivet(7, 54, 2.8)]}</svg>)}
  </>;
}
