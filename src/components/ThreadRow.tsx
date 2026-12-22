import type { ReactNode } from 'react';
import { openThread } from '../services/browser/api';
import { newLabel } from '../utils/text';
import { useToast } from './toast';

interface ThreadRowProps {
  title: string;
  url: string;
  category: string;
  detail: string;
  done?: boolean;
  unread?: boolean;
  /** Commenti nuovi dall'ultima visita. */
  fresh?: number;
  actions?: ReactNode;
  children?: ReactNode;
}

export function ThreadRow({ title, url, category, detail, done, unread, fresh = 0, actions, children }: ThreadRowProps) {
  const toast = useToast();
  return (
    <li className="m0t-row px-4 py-2.5">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <a
            href={url}
            className={`font-semibold leading-snug wrap-anywhere hover:underline ${done ? 'text-muted line-through' : ''}`}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey) return;
              event.preventDefault();
              void toast.run(() => openThread(url));
            }}
          >
            {title}
          </a>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
            {unread && <span className="m0t-badge">NON LETTA</span>}
            {fresh > 0 && <span className="font-mono font-bold text-active">+{newLabel(fresh)}</span>}
            {category && <span className="m0t-tag">{category}</span>}
            <span>{detail}</span>
          </p>
        </div>
        {actions && <div className="flex shrink-0">{actions}</div>}
      </div>
      {children}
    </li>
  );
}
