import { useEffect, useRef, useState } from 'react';
import API_URL, { apiFetch } from '../config/api';
const empty = () => ({ activeEditingSeconds: 0, editEvents: 0, pasteEvents: 0, pastedCharacters: 0, largestInsertion: 0, tabSwitches: 0, focusLosses: 0, hiddenSeconds: 0 });
export default function useAttemptActivity(problemId, enabled) {
    const data = useRef(empty());
    const lastEdit = useRef(0);
    const [attempt, setAttempt] = useState(null);
    const [clock, setClock] = useState(0);
    const [error, setError] = useState('');
    const [revision, setRevision] = useState(0);
    const [display, setDisplay] = useState(empty());
    useEffect(() => {
        if (!enabled) return;
        const controller = new AbortController();
        data.current = empty();
        lastEdit.current = 0;
        async function start() {
            try {
                const response = await apiFetch(`${API_URL}/api/attempts`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ problemId: Number(problemId) }), signal: controller.signal });
                if (!response.ok) throw new Error('Unable to start attempt tracking.');
                const result = await response.json();
                if (!controller.signal.aborted) { setAttempt({ ...result, problemId, revision }); setError(''); }
            } catch { if (!controller.signal.aborted) setError('Unable to start attempt tracking. Please retry.'); }
        }
        void start();
        const hidden = () => { if (document.hidden) data.current.tabSwitches++; };
        const blur = () => { data.current.focusLosses++; };
        document.addEventListener('visibilitychange', hidden);
        window.addEventListener('blur', blur);
        const tick = setInterval(() => {
            if (document.hidden) data.current.hiddenSeconds++;
            if (!document.hidden && document.hasFocus() && Date.now() - lastEdit.current < 15000) data.current.activeEditingSeconds++;
            setClock(Date.now());
            setDisplay({ ...data.current });
        }, 1000);
        return () => { controller.abort(); clearInterval(tick); document.removeEventListener('visibilitychange', hidden); window.removeEventListener('blur', blur); };
    }, [problemId, enabled, revision]);
    const ready = enabled && attempt?.problemId === problemId && attempt?.revision === revision;
    return {
        ready, error, display,
        elapsed: ready ? Math.max(0, Math.floor((clock - Date.parse(attempt.startedAt)) / 1000)) : 0,
        retry: () => { setError(''); setRevision(value => value + 1); },
        edit: (before, after) => { if (!ready) return; data.current.editEvents++; data.current.largestInsertion = Math.max(data.current.largestInsertion, Math.max(0, after.length - before.length)); lastEdit.current = Date.now(); },
        paste: event => { if (!ready) return; data.current.pasteEvents++; data.current.pastedCharacters += event.clipboardData.getData('text').length; },
        snapshot: () => ready ? { attemptId: attempt.attemptId, signals: { ...data.current } } : {},
    };
}
