/** One fighter, drawn. Used in lists, on the battlefield and on the figures of the table. */
export function Soldat({ unit, color }: { unit: string; color: string }) {
  const man = (x = 0, y = 0) => <g transform={`translate(${x} ${y})`}><path d="M-5 0v-11h4.4V0zM.6 0v-11H5V0z" fill="#3a3038" /><path d="M-6.5-10v-10q0-4 6.5-4t6.5 4v10z" fill={color} /><circle cy="-28" r="4.6" fill="#e3b58e" /></g>;
  const helm = <path d="M-5.4-28q0-7 5.4-7t5.4 7z" fill="#aeb4c0" />, spear = <path d="M10 0v-36l-2-1 2-6 2 6-2 1" stroke="#8a6240" strokeWidth="1.6" fill="#cfd5df" />;
  switch (unit) {
    case 'miliz': return <g>{man()}<path d="M-7-29q7-9 14 0z" fill="#b98f4a" /><path d="M10 0v-30M6-37v7h8v-7M10-37v7" stroke="#8a6240" strokeWidth="1.8" fill="none" /></g>;
    case 'schuetzen': return <g>{man()}<path d="M-5-27q-1-9 6-8 6 1 4 8z" fill="#3d6a48" /><path d="M9-34q9 14 0 28" stroke="#8a6240" strokeWidth="2.2" fill="none" /><path d="M9-34v28M2-20h12" stroke="#efe6d2" strokeWidth=".9" /></g>;
    case 'reiter': return <g><path d="M-14 0l2-12q-3-6 4-7h14l5-9 5 1 1 8-5 3-1 7 1 9h-3l-2-8h-13l-2 8z" fill="#7a5236" /><path d="M-13-17q-5 4-4 11" stroke="#4a3022" strokeWidth="2.6" fill="none" /><g transform="translate(-2 -13) scale(.82)">{man()}{helm}</g><path d="M-2-24L18-40" stroke="#8a6240" strokeWidth="1.8" /><path d="M16-41l5-1-3 5z" fill="#cfd5df" /></g>;
    case 'soeldner': return <g>{man()}{helm}<path d="M-3-35q3-6 9-3-4 0-4 4z" fill={color} /><path d="M9-8l7-22 2 1-5 22z" fill="#cfd5df" /><path d="M6-11l8 3" stroke="#8a6240" strokeWidth="2.4" /></g>;
    case 'geschuetz': return <g stroke="#5a3c26" strokeWidth="3" fill="none"><path d="M-16-4h32M-10-4l8-16 8 16M-2-20l16-14" /><path d="M10-38a5 5 0 0 0 8 5z" fill="#5a3c26" /><circle cx="-12" cy="-3" r="4" fill="#8a6240" /><circle cx="12" cy="-3" r="4" fill="#8a6240" /><path d="M-2-20l-12 7" /></g>;
    default: return <g>{spear}{man()}{helm}<path d="M-12-20h9v7q0 5-4.500 7-4.500-2-4.500-7z" fill={color} stroke="#f3d28b" strokeWidth="1.2" /></g>;
  }
}
