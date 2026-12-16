import "./CodeEditor.css";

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

            <aside className="attempt-activity" aria-label="Attempt activity">
                <p>Attempt tracking is on: editing time, paste counts and tab/focus changes are recorded for your learning report. These signals do not prove copying. Reloading starts a new attempt.</p>
                {tracking?.error ? <p role="alert">{tracking.error} <button onClick={tracking.retry}>Retry tracking</button></p> : !tracking?.ready ? <p>Starting your attempt...</p> : (
                    <p>Elapsed: {tracking.elapsed}s · Active editing: {tracking.display.activeEditingSeconds}s · Pastes: {tracking.display.pasteEvents} · Tab switches: {tracking.display.tabSwitches} · Focus losses: {tracking.display.focusLosses}</p>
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