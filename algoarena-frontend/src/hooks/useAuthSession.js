import { useEffect, useState } from 'react';
import API_URL, { apiFetch } from '../config/api';

// Only the server session unlocks solving; localStorage is UI state, not proof of login.
export default function useAuthSession() {
    const [session, setSession] = useState({ status: 'checking', user: null });
    useEffect(() => {
        let active = true;
        let controller;
        async function check() {
            controller?.abort();
            const request = new AbortController();
            controller = request;
            try {
                const response = await apiFetch(`${API_URL}/api/users/me`, { signal: request.signal });
                if (!response.ok && response.status !== 401) throw new Error('Unable to check your session.');
                const user = response.ok ? await response.json() : null;
                if (!active || request.signal.aborted) return;
                if (user) {
                    localStorage.setItem('algoarenaUser', JSON.stringify(user));
                    localStorage.setItem('userId', String(user.userId));
                } else {
                    localStorage.removeItem('algoarenaUser');
                    localStorage.removeItem('userId');
                }
                setSession({ status: user ? 'authenticated' : 'guest', user });
            } catch {
                if (active && !request.signal.aborted) setSession({ status: 'error', user: null });
            }
        }
        const refresh = () => {
            setSession({ status: 'checking', user: null });
            void check();
        };
        void check();
        window.addEventListener('authChanged', refresh);
        return () => { active = false; controller?.abort(); window.removeEventListener('authChanged', refresh); };
    }, []);
    return { ...session, retry: () => window.dispatchEvent(new Event('authChanged')) };
}
