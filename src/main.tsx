import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initThemeOnBoot } from './utils/theme';

initThemeOnBoot();

createRoot(document.getElementById('root')!).render(<App />);

