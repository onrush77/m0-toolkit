import { Bookmark, CodeXml, History, LayoutDashboard, NotebookPen, Search, Settings, type LucideIcon } from 'lucide-react';
import type { View } from '../modules/navigation/view';

export const MODULES: { view: View; label: string; icon: LucideIcon }[] = [
  { view: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { view: 'saved', label: 'Saved Threads', icon: Bookmark },
  { view: 'tracker', label: 'Thread Tracker', icon: History },
  { view: 'search', label: 'Smart Search', icon: Search },
  { view: 'markdown', label: 'Markdown Tools', icon: NotebookPen },
  { view: 'code', label: 'Code Formatter', icon: CodeXml },
  { view: 'settings', label: 'Settings', icon: Settings },
];
