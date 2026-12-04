// Ulaz admin panela (gradi se u paketu: scripts/paket.mjs → admin/app.js).
import { render } from 'preact';
import App from './App';
import './admin.css';

render(<App />, document.getElementById('app')!);
