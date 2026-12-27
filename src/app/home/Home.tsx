import { AREAS } from '@/core/registry';
import { AreaPage } from '../AreaPage';
export function Home() { return <>{AREAS.map((a) => <AreaPage key={a.id} area={a.id} />)}</>; }
