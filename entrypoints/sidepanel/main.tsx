import { createRoot } from 'react-dom/client';
import '../../src/styles/ui.css';
import { Sidebar } from './Sidebar';

createRoot(document.getElementById('root')!).render(<Sidebar />);
