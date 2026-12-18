import { PencilLine, ClipboardPaste, PanelsTopLeft, Focus } from 'lucide-react';
import TimeWheel from "../TimeWheel/TimeWheel";
import "./CodeEditor.css";
const duration = value => {
    const seconds = Math.max(0, Math.floor(value || 0));
    return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`;
};

function CodeEditor({
    code,
    setCode,
    language,
    onSubmit,
    running,
    tracking
}) {

    return (
        <section className="code-editor">

            <div className="code-editor-header">

                <div>
                    <span className="code-editor-label">
                        CODE EDITOR
                    </span>

                    <span className="code-editor-language">
                        {language}
                    </span>
                </div>

                <span className="code-editor-status">
                    READY
                </span>

            </div>

            {tracking?.ready && <TimeWheel seconds={tracking.elapsed} />}

            <aside className="attempt-activity" aria-label="Attempt activity">
                <p>Attempt tracking is on: editing time, paste counts and tab/focus changes are recorded for your learning report. These signals do not prove copying. Reloading starts a new attempt.</p>
                {tracking?.error ? <p role="alert">{tracking.error} <button onClick={tracking.retry}>Retry tracking</button></p> : !tracking?.ready ? <p>Starting your attempt...</p> : (
                    <dl className="attempt-metrics">
                        {[
                            [PencilLine, 'Active editing', duration(tracking.display.activeEditingSeconds), 'Estimated time spent actively editing.'],
                            [ClipboardPaste, 'Pastes', tracking.display.pasteEvents, 'Paste events observed in the editor.'],
                            [PanelsTopLeft, 'Tab switches', tracking.display.tabSwitches, 'Times this page became hidden.'],
                            [Focus, 'Focus losses', tracking.display.focusLosses, 'Times the window lost focus; these can overlap tab switches.'],
                        ].map(([Icon, label, value, description]) => (
                            <div className="attempt-metric" key={label} title={description}>
                                <dt><Icon size={16} aria-hidden="true" /><span>{label}</span></dt>
                                <dd>{value ?? 0}</dd>
                            </div>
                        ))}
                    </dl>
                )}
            </aside>
            <div className="code-editor-body">

                <div className="line-numbers">
                    {code
                        .split("\n")
                        .map((_, index) => (
                            <span key={index}>
                                {index + 1}
                            </span>
                        ))}
                </div>

                <textarea
                    value={code}
                    onChange={(e) => { tracking?.edit(code, e.target.value); setCode(e.target.value); }}
                    onPaste={tracking?.paste}
                    disabled={!tracking?.ready}
                    spellCheck="false"
                    placeholder="// Write your solution here..."
                    className="code-input"
                />

            </div>

            <div className="code-editor-footer">

                <span>
                    Write your solution and submit it for evaluation.
                </span>

                <button
                    className="submit-code-button"
                    onClick={onSubmit}
                    disabled={running || !tracking?.ready}
                >
                    {running ? "Running…" : "Submit Code"}
                    <span>→</span>
                </button>

            </div>

        </section>
    );
}

export default CodeEditor;