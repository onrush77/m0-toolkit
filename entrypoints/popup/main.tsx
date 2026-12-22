import { createRoot } from 'react-dom/client';
import '../../src/styles/ui.css';
import { Popup } from './Popup';

createRoot(document.getElementById('root')!).render(<Popup />);
