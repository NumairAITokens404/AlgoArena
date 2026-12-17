import { useEffect, useRef, useState } from 'react';
import { Check, CircleDashed, Code2, ArrowUpRight, RotateCcw, Pause, Play, TriangleAlert } from 'lucide-react';

const checks = [
    ['Test cases passed', 'All four cases return the correct pair.'],
    ['Your approach, understood', 'A hash map tracks values you have already seen.'],
    ['Complexity reasoning is missing', 'Explained: one pass, average O(1) lookups, O(n) total.'],
    ['Duplicate-value case is not explained', 'Checked: lookup before insertion prevents reusing an index.'],
    ['Next practice target is missing', 'Next: reinforce hash maps with First Unique Character.'],
];
export default function AttemptPreview() {
    const root = useRef(null);
    const [step, setStep] = useState(0);
    const [paused, setPaused] = useState(false);
    const [visible, setVisible] = useState(true);
    const [reduced, setReduced] = useState(false);
    useEffect(() => {
        const media = window.matchMedia('(prefers-reduced-motion: reduce)');
        const update = () => { setReduced(media.matches); if (media.matches) setStep(5); };
        update(); media.addEventListener('change', update);
        const observer = new IntersectionObserver(entries => setVisible(entries[0].isIntersecting));
        observer.observe(root.current);
        return () => { media.removeEventListener('change', update); observer.disconnect(); };
    }, []);
    useEffect(() => {
        if (paused || reduced || !visible) return;
        const interval = setInterval(() => { if (!document.hidden) setStep(value => (value + 1) % 13); }, 1800);
        return () => clearInterval(interval);
    }, [paused, reduced, visible]);
    const stage = step;
    const complete = stage >= 8;
    const warningPhase = stage >= 3 && stage < 8;
    const resolvedWarnings = Math.max(0, Math.min(3, stage - 5));
    const cleared = Math.min(stage, 2) + resolvedWarnings;
    const percent = complete ? 100 : cleared * 20;
    return <div className="attempt-preview" ref={root} id="walkthrough">
        <div className="attempt-demo-label"><span className="status-dot" />AN ILLUSTRATIVE WALKTHROUGH</div>
        <article className="attempt-sheet" aria-label="Example of a solution review, not a real submission">
            <header className="attempt-sheet-bar"><span><Code2 size={16} /> SOLUTION · 001</span><span className={`attempt-state ${complete ? 'complete' : warningPhase ? 'has-warnings' : ''}`}>{complete ? 'Review complete' : warningPhase ? `${3 - resolvedWarnings} points to clarify` : 'Reviewing solution'}</span></header>
            <div className="attempt-sheet-intro">
                <div><span className="sheet-eyebrow">HASH MAP · EASY</span><h2>Two Sum</h2><p>Accepted. Now, explain why.</p></div>
                <div className={`attempt-ring ${warningPhase ? 'has-warnings' : ''}`}  role="img" aria-label={`Walkthrough progress ${percent} percent`}>
                    <svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27" /><circle className="ring-fill" cx="32" cy="32" r="27" strokeDasharray="169.65" strokeDashoffset={169.65 * (1 - percent / 100)} /></svg>
                    <span>{percent}<small>%</small></span>
                </div>
            </div>
            <div className="preview-code"><span>01</span><code><i>const</i> complement = target - nums[i];</code><span>02</span><code><i>if</i> (seen.has(complement)) {'{'}</code><span>03</span><code>  <i>return</i> [seen.get(complement), i];</code><span>04</span><code>{'}'}</code></div>
            <ol className="attempt-checks">
                {checks.map(([label, note], index) => {
                    const correction = index >= 2;
                    const done = correction ? index - 2 < resolvedWarnings : index < Math.min(stage, 2);
                    const warning = correction && stage >= index + 1 && !done;
                    const notes = ['Explain why this is O(n), rather than just stating it.', 'Show what happens when nums contains [3, 3].', 'Choose a related challenge to reinforce the concept.'];
                    return <li key={label} className={warning ? 'check-warning' : done ? 'check-done' : 'check-current'}>
                        <span className={`check-symbol ${warning ? 'warning' : done ? 'done' : ''}`}><CircleDashed size={16} className={!warning && !done ? 'symbol-visible' : ''} /><TriangleAlert size={16} className={warning ? 'symbol-visible' : ''} /><Check size={16} className={done ? 'symbol-visible' : ''} /></span>
                        <div><span className={`check-label ${done && correction ? 'check-resolved' : ''}`}>{label}</span>
                            {correction ? <div className="check-note-stack">
                                <p aria-hidden={!warning} className={`check-warning-note ${warning ? 'note-visible' : ''}`}>{notes[index - 2]}</p>
                                <p aria-hidden={!done} className={`check-correction ${done ? 'note-visible' : ''}`}>{note}</p>
                                <p aria-hidden={warning || done} className={`check-awaiting ${!warning && !done ? 'note-visible' : ''}`}>Waiting for the understanding check.</p>
                            </div> : <div className="check-note-stack">
                                <p aria-hidden={!done} className={`check-note ${done ? 'note-visible' : ''}`}>{note}</p>
                                <p aria-hidden={done} className={`check-note ${!done ? 'note-visible' : ''}`}>Reviewing your submitted solution…</p>
                            </div>}
                        </div>
                    </li>;
                })}
            </ol>
            <footer className="attempt-sheet-footer"><span>{complete ? 'Gaps clarified. Keep building understanding.' : warningPhase ? 'Correct code still needs a clear explanation.' : 'Checking the reasoning behind the code…'}</span><span className={complete ? 'review-ready' : warningPhase ? 'review-warning' : 'review-pending'}>{complete ? <Check size={14} /> : <TriangleAlert size={14} />}{complete ? 'Ready to grow' : warningPhase ? 'Needs explanation' : 'In progress'}</span></footer>
        </article>
        <div className="attempt-side-note"><span>THE NEXT STEP</span><strong>Understanding.</strong><small>Every solution has a why.</small></div>
        <div className="attempt-preview-controls"><button onClick={() => setPaused(value => !value)} aria-label={paused ? 'Play walkthrough' : 'Pause walkthrough'}>{paused ? <Play size={13} /> : <Pause size={13} />}{paused ? 'Play' : 'Pause'}</button><button onClick={() => { setStep(0); setPaused(false); }}><RotateCcw size={13} /> Replay</button><button onClick={() => { setStep(warningPhase ? 8 : 5); setPaused(true); }}>{warningPhase ? 'Show corrections' : 'Show warnings'}</button><span>Demo only <ArrowUpRight size={12} /></span></div>
    </div>;
}
