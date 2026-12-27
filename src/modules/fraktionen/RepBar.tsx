import { repColor } from './ranks';
/** Bar from the middle: left bad, right good. */
export function RepBar({ value }: { value: number }) {
  return <span className="fraktionen-balken" role="img" aria-label={`Ruf ${value}`}><i style={{ background: repColor(value), left: value < 0 ? `${50 + value / 2}%` : '50%', width: `${Math.abs(value) / 2}%` }} /></span>;
}
