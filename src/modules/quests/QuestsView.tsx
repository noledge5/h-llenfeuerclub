import { useLiveQuery } from 'dexie-react-hooks';
import Board from '~icons/game-icons/wooden-sign';
import Book from '~icons/game-icons/open-book';
import List from '~icons/lucide/list-checks';
import Trail from '~icons/game-icons/trail';
import Plus from '~icons/lucide/plus';
import { campaignCalendar } from '@/core/clock';
import { useCampaign, useCampaignId, useEntities } from '@/core/hooks';
import type { ModuleViewProps } from '@/core/registry';
import { navigate } from '@/core/router';
import { Button, EmptyState, LinkButton, Page, PageHead, Panel, Tabs } from '@/ui';
import { BoardView, ListView } from './Board';
import { Chain } from './Chain';
import { Journal } from './Journal';
import { isClosed, newQuest } from './logic';
import { QuestDetail } from './QuestDetail';
import './quests.css';

type View = 'brett' | 'liste' | 'faden' | 'journal';
export default function QuestsView({ id, query }: ModuleViewProps) {
  const cid = useCampaignId(), campaign = useCampaign();
  const cal = useLiveQuery(() => campaignCalendar(campaign), [campaign?.data.calendarId]);
  const quests = useEntities('quest', { scope: 'kampagne' });
  if (!cid) return <Page><EmptyState icon={Board} title="Erst eine Kampagne wählen" action={<LinkButton href="#/m/kampagnen" variant="haupt">Zu den Kampagnen</LinkButton>}>Quests gehören immer zu einer Kampagne.</EmptyState></Page>;
  if (!quests) return null;
  const now = campaign?.data.time ?? 0;
  if (id) {
    const q = quests.find((x) => x.id === id);
    return <Page>{q ? <QuestDetail key={q.id} quest={q} quests={quests} now={now} cal={cal} /> : <EmptyState icon={Board} title="Diese Quest gibt es hier nicht" action={<LinkButton href="#/m/quests" variant="haupt">Zum Brett</LinkButton>}>Sie wurde gelöscht oder gehört zu einer anderen Kampagne.</EmptyState>}</Page>;
  }
  const view = (['liste', 'faden', 'journal'].includes(query.get('ansicht') ?? '') ? query.get('ansicht') : 'brett') as View;
  const add = async () => { const q = await newQuest(cid); navigate(`m/quests/${q.id}`); };
  const open = quests.filter((q) => !isClosed(q.data.status)).length;
  return <Page>
    <PageHead icon={Board} title="Quests & Journal" lead={quests.length ? `${open} ${open === 1 ? 'offener Auftrag' : 'offene Aufträge'}, ${quests.length - open} abgeschlossen` : 'Aufträge aushängen, verfolgen, belohnen'} actions={<Button variant="haupt" icon={Plus} onClick={() => void add()}>Neue Quest</Button>} />
    <Tabs value={view} onChange={(v) => navigate(v === 'brett' ? 'm/quests' : `m/quests?ansicht=${v}`)} tabs={[{ value: 'brett', label: 'Brett', icon: Board }, { value: 'liste', label: 'Liste', icon: List, count: quests.length }, { value: 'faden', label: 'Roter Faden', icon: Trail }, { value: 'journal', label: 'Spielerjournal', icon: Book }]} />
    {view === 'brett' && <BoardView quests={quests} now={now} onNew={() => void add()} />}
    {view === 'liste' && <ListView quests={quests} now={now} />}
    {view === 'faden' && <Panel><Chain quests={quests} /></Panel>}
    {view === 'journal' && <Journal quests={quests} cal={cal} />}
  </Page>;
}
