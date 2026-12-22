import axios from 'axios';

// Same-origin requests use Vite's development proxy or Express after npm start.
const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
axios.defaults.withCredentials = true;
export function apiFetch(url, options = {}) {
    return fetch(url, { ...options, credentials: 'include' });
}
export default API_URL;
