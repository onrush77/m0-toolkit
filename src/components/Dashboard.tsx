import { useActivePage } from '../hooks/useActivePage';
import type { View } from '../modules/navigation/view';
import type { Library } from '../services/storage/repository';
import { timeAgo } from '../utils/text';
import { CurrentThread } from './CurrentThread';
import { ThreadRow } from './ThreadRow';
import { EmptyState, Section } from './ui';

export function Dashboard({ library, navigate }: { library: Library; navigate: (view: View) => void }) {
  const { page, refresh } = useActivePage();
  const { bookmarks, visits } = library;
  const stats: { label: string; value: number; view: View }[] = [
    { label: 'Salvate', value: bookmarks.length, view: 'saved' },
    { label: 'Da completare', value: bookmarks.filter((b) => b.status === 'open').length, view: 'saved' },
    { label: 'Non lette', value: visits.filter((v) => !v.read).length, view: 'tracker' },
  ];
  return (
    <>
      <div className="grid grid-cols-3 bg-tint">
        {stats.map((s) => (
          <button key={s.label} type="button" className="px-3 py-3 text-left hover:text-active" onClick={() => navigate(s.view)}>
            <strong className="block font-mono text-lg font-bold text-active">{s.value}</strong>
            <span className="text-xs text-muted">{s.label}</span>
          </button>
        ))}
      </div>
      <Section title="Discussione aperta">
        <CurrentThread page={page} refresh={refresh} library={library} withExport />
      </Section>
      <h2 className="px-4 pt-4 pb-1 font-mono text-base font-bold">Ultime visitate</h2>
      {visits.length ? (
        <ul>
          {visits.slice(0, 6).map((v) => (
            <ThreadRow key={v.id} title={v.title} url={v.url} category={v.category} unread={!v.read} detail={timeAgo(v.lastVisitAt)} />
          ))}
        </ul>
      ) : (
        <EmptyState title="Ancora nessuna visita">Le discussioni che apri compariranno qui.</EmptyState>
      )}
    </>
  );
}
