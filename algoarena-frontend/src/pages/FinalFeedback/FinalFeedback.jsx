import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import API_URL, { apiFetch } from '../../config/api';
import { getLoggedInUserId } from '../../services/authUtils';
import FeedbackHeader from '../../components/feedback/final-feedback/FeedbackHeader/FeedbackHeader';
import AILearningFeedback from '../../components/feedback/final-feedback/AILearningFeedback/AILearningFeedback';
import YourApproach from '../../components/feedback/final-feedback/YourApproach/YourApproach';
import ImproveSolution from '../../components/feedback/final-feedback/ImproveSolution/ImproveSolution';
import NextFocus from '../../components/feedback/final-feedback/NextFocus/NextFocus';
import PracticeQuestions from '../../components/feedback/final-feedback/PracticeQuestions/PracticeQuestions';
import FeedbackActions from '../../components/feedback/final-feedback/FeedbackActions/FeedbackActions';
import './FinalFeedback.css';

function FinalFeedback() {
    const navigate = useNavigate();
    const location = useLocation();
    const submissionId = Number(new URLSearchParams(location.search).get('submissionId') || location.state?.submissionId);
    const userId = getLoggedInUserId();
    const validSession = Number.isSafeInteger(submissionId) && submissionId > 0 && Boolean(userId);
    const [report, setReport] = useState(null);
    const [recommendations, setRecommendations] = useState([]);
    const [loading, setLoading] = useState(validSession);
    const [error, setError] = useState(validSession ? '' : 'Open a feedback report from a completed quiz while logged in.');
    const [retry, setRetry] = useState(0);

    useEffect(() => {
        if (!validSession) return;
        let active = true;
        const controller = new AbortController();
        async function load() {
            try {
                const response = await apiFetch(`${API_URL}/api/evaluations/submission/${submissionId}/final-feedback`, { signal: controller.signal });
                if (!response.ok) throw new Error((await response.json()).message || 'Unable to load your report.');
                const result = await response.json();
                // Feedback creates evaluations, so recommendations must follow it.
                const practice = await apiFetch(`${API_URL}/api/evaluations/user/${userId}/recommendations`, { signal: controller.signal });
                const items = practice.ok ? await practice.json() : [];
                if (!active) return;
                setReport(result);
                setRecommendations(items);
            } catch (err) {
                if (active) setError(err.message);
            } finally {
                if (active) setLoading(false);
            }
        }
        void load();
        return () => { active = false; controller.abort(); };
    }, [submissionId, userId, validSession, retry]);

    if (loading) return (
        <div className="final-feedback-loading"><div className="final-feedback-loading-card">
            <div className="final-feedback-spinner" /><h2>Preparing your learning report</h2>
            <p>Loading your submission and quiz results...</p>
        </div></div>
    );
    if (error) return (
        <div className="final-feedback-error"><div className="final-feedback-error-card">
            <h2>Unable to load feedback</h2><p role="alert">{error}</p>
            {validSession && <button onClick={() => { setError(''); setLoading(true); setRetry(value => value + 1); }}>Try again</button>}
            <button onClick={() => navigate('/problems')}>Back to problems</button>
        </div></div>
    );
    const practiceMode = report?.provider === 'practice';
    return (
        <main className="final-feedback-page"><div className="final-feedback-container">
            {practiceMode && <p role="status" className="practice-mode-notice">Practice mode · Your answers are saved. AI grading is not enabled.</p>}
            <FeedbackHeader practiceMode={practiceMode} />
            <section className="ai-learning-feedback" aria-label="Attempt activity report">
                <h2>Attempt activity</h2>
                {report?.activity?.available ? <>
                    <p>Server elapsed time: {report.activity.elapsedSeconds}s · Active editing: {report.activity.activeEditingSeconds}s · Edits: {report.activity.editEvents}</p>
                    <p>Paste events: {report.activity.pasteEvents} · Pasted characters: {report.activity.pastedCharacters} · Largest insertion: {report.activity.largestInsertion} characters</p>
                    <p>Tab switches: {report.activity.tabSwitches} · Focus losses: {report.activity.focusLosses} · Hidden time: {report.activity.hiddenSeconds}s</p>
                    <p>{report.activity.flags.length ? 'Signals to review:' : 'No review flags observed. This does not verify authorship.'}</p>
                    {!!report.activity.flags.length && <ul>{report.activity.flags.map(flag => <li key={flag}>{flag}</li>)}</ul>}
                </> : <p>No activity data was recorded for this submission.</p>}
                <p>{report?.activity?.interpretation}</p>
                {report?.activitySummary && <><h3>AI activity summary</h3><p>{report.activitySummary}</p></>}
            </section>
            {practiceMode ? (
                <section className="ai-learning-feedback">
                    <h2>Practice completed</h2>
                    <p>{report.overallUnderstanding}</p>
                    <h3>Concept to revisit</h3>
                    <p>{report.keyTakeaway}</p>
                </section>
            ) : (
                <>
                    <section className="final-feedback-section">
                        <AILearningFeedback overallUnderstanding={report?.overallUnderstanding}
                            whatYouUnderstand={report?.whatYouUnderstand || []}
                            whatYouShouldImprove={report?.whatYouShouldImprove || []} keyTakeaway={report?.keyTakeaway} />
                    </section>
                    <section className="final-feedback-section">
                        <YourApproach approach={report?.approach} explanation={report?.strengths}
                            timeComplexity={report?.timeComplexity} spaceComplexity={report?.spaceComplexity} />
                    </section>
                    <section className="final-feedback-section">
                        <ImproveSolution currentApproach={report?.approach} currentTime={report?.timeComplexity}
                            currentSpace={report?.spaceComplexity} optimizedApproach={report?.optimalApproach}
                            optimizedTime={report?.optimalTimeComplexity} optimizedSpace={report?.optimalSpaceComplexity} />
                    </section>
                </>
            )}
            <section className="final-feedback-section"><NextFocus concept={report?.nextFocus} /></section>
            <section className="final-feedback-section"><PracticeQuestions recommendations={recommendations} /></section>
            <FeedbackActions onViewProgress={() => navigate('/dashboard')} onContinue={() => navigate('/problems')} />
            <footer className="final-feedback-footer"><span>AlgoArena Learning Report</span></footer>
        </div></main>
    );
}
export default FinalFeedback;
