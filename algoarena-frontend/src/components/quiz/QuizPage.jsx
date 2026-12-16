import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import API_URL, { apiFetch } from '../../config/api';
import { getLoggedInUserId } from '../../services/authUtils';
import QuizProgress from './QuizProgress';
import QuizQuestionCard from './QuizQuestionCard';
import './QuizPage.css';

function QuizPage() {
    const location = useLocation();
    const navigate = useNavigate();
    const submissionId = Number(new URLSearchParams(location.search).get('submissionId') || location.state?.submissionId);
    const userId = getLoggedInUserId();
    const validSession = Number.isSafeInteger(submissionId) && submissionId > 0 && Boolean(userId);
    const [questions, setQuestions] = useState([]);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [answer, setAnswer] = useState('');
    const [loading, setLoading] = useState(validSession);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState(validSession ? '' : 'Open a quiz from an accepted solution while logged in.');

    useEffect(() => {
        if (!validSession) return;
        let active = true;
        const controller = new AbortController();
        async function load() {
            try {
                const responses = await Promise.all([
                    apiFetch(`${API_URL}/api/quiz-questions/submission/${submissionId}`, { signal: controller.signal }),
                    apiFetch(`${API_URL}/api/quiz-answers/submission/${submissionId}`, { signal: controller.signal }),
                ]);
                for (const response of responses) {
                    if (!response.ok) throw new Error((await response.json()).message || 'Unable to load the quiz.');
                }
                const [loadedQuestions, answers] = await Promise.all(responses.map(response => response.json()));
                if (!active) return;
                const sorted = loadedQuestions.sort((a, b) => a.questionNumber - b.questionNumber);
                if (!sorted.length) throw new Error('No quiz questions found. Start the quiz from your accepted solution.');
                const index = sorted.findIndex(question => !answers.some(saved => saved.questionId === question.id));
                if (index < 0) {
                    navigate(`/final-feedback?submissionId=${submissionId}`, { replace: true });
                    return;
                }
                setQuestions(sorted);
                setCurrentIndex(index);
            } catch (err) {
                if (active) setError(err.message);
            } finally {
                if (active) setLoading(false);
            }
        }
        void load();
        return () => { active = false; controller.abort(); };
    }, [submissionId, validSession, navigate]);

    async function submitAnswer() {
        if (!answer.trim() || submitting || !questions[currentIndex]) return;
        setSubmitting(true);
        setError('');
        try {
            const response = await apiFetch(`${API_URL}/api/quiz-answers`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ questionId: questions[currentIndex].id, submissionId, userId, answer: answer.trim() }),
            });
            if (!response.ok) throw new Error((await response.json()).message || 'Unable to submit your answer.');
            if (currentIndex === questions.length - 1) {
                navigate(`/final-feedback?submissionId=${submissionId}`);
            } else {
                setCurrentIndex(index => index + 1);
                setAnswer('');
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    }
    if (loading) return (
        <div className="quiz-page"><div className="quiz-loading-card">
            <div className="quiz-spinner" /><h2>Preparing your quiz</h2><p>Loading your understanding questions...</p>
        </div></div>
    );
    if (!questions.length) return (
        <div className="quiz-page"><div className="quiz-error-card">
            <h2>Unable to load quiz</h2><p role="alert">{error}</p>
            <button onClick={() => navigate('/problems')}>Back to problems</button>
        </div></div>
    );
    return (
        <div className="quiz-page"><div className="quiz-container">
            <header className="quiz-header">
                <div className="quiz-header-badge"><span className="quiz-badge-dot" />UNDERSTANDING CHECK</div>
                <h1>Test Your Understanding</h1>
                <p>Your code was accepted. Now explain the ideas behind your solution.</p>
            </header>
            <QuizProgress currentQuestion={currentIndex + 1} totalQuestions={questions.length} />
            {error && <div className="quiz-inline-error" role="alert">{error}</div>}
            <QuizQuestionCard question={questions[currentIndex]} answer={answer} setAnswer={setAnswer}
                onSubmit={submitAnswer} submitting={submitting} isLastQuestion={currentIndex === questions.length - 1} />
            <div className="quiz-footer"><span>
                {questions[0]?.provider === 'practice'
                    ? 'Practice mode: answers are saved without AI grading.'
                    : 'Your answers are evaluated privately to understand your learning progress.'}
            </span></div>
        </div></div>
    );
}
export default QuizPage;
