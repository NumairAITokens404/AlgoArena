import useAttemptActivity from "../../hooks/useAttemptActivity";
import { LockKeyhole } from "lucide-react";
import useAuthSession from "../../hooks/useAuthSession";

import { useEffect, useRef, useState } from "react";

import {
    Link,
    useNavigate,
    useParams
} from "react-router-dom";


import ProblemDescription
    from "../../components/problemDetails/ProblemDescription/ProblemDescription";

import LanguageSelector
    from "../../components/problemDetails/LanguageSelector/LanguageSelector";

import CodeEditor
    from "../../components/problemDetails/CodeEditor/CodeEditor";

import ExecutionResult
    from "../../components/problemDetails/ExecutionResult/ExecutionResult";

import ProblemBackButton
    from "../../components/problems/ProblemBackButton/ProblemBackButton";

import ExecutionResultModal
    from "../../components/problemDetails/ExecutionResultModal/ExecutionResultModal";


import {
    getProblemById,
    // createAcceptedSubmission,
    generateQuizQuestions
} from "../../services/problemService";

import {
    runCode
} from "../../services/codeExecutionService";

import {
    getLoggedInUserId
} from "../../services/authUtils";


import "./ProblemDetails.css";


function ProblemDetails() {

    const navigate = useNavigate();

    const { id } = useParams();
    const session = useAuthSession();
    const canSolve = session.status === 'authenticated';
    const tracking = useAttemptActivity(id, canSolve);
    const loginUrl = `/login?redirect=${encodeURIComponent(`/problems/${id}`)}`;


    const [problem, setProblem] =
        useState(null);

    const [loading, setLoading] =
        useState(true);

    const [error, setError] =
        useState("");

    const drafts = useRef({});
    const [language, setLanguage] =
        useState("JavaScript");

    const [code, setCode] =
        useState("");

    const [executionResult, setExecutionResult] =
        useState(null);

    const [running, setRunning] =
        useState(false);

    const [startingQuiz, setStartingQuiz] =
        useState(false);


    /*
     * ==========================================
     * LOAD PROBLEM
     * ==========================================
     */

    useEffect(() => {

        const fetchProblem = async () => {

            try {

                setLoading(true);
                setError("");

                const data =
                    await getProblemById(id);

                setProblem(data);
                drafts.current = {};
                setLanguage("JavaScript");

                setCode(
                    data.starterCode || ""
                );

                setExecutionResult(null);

            } catch (err) {

                console.error(
                    "Error fetching problem:",
                    err
                );

                setError(
                    "Unable to load this problem."
                );

            } finally {

                setLoading(false);

            }

        };


        fetchProblem();

    }, [id]);


    /*
     * ==========================================
     * RUN CODE
     * ==========================================
     */

    const changeLanguage = next => {
        drafts.current[language] = code;
        setCode(drafts.current[next] ?? problem.starterCodes?.[next] ?? "");
        setLanguage(next);
        setExecutionResult(null);
    };
    const handleSubmit = async () => {
        if (!canSolve) { navigate(loginUrl); return; }

        try {

            setRunning(true);

            setExecutionResult(null);


            const result =
                await runCode(
                    id,
                    code,
                    tracking.snapshot(),
                    language
                );


            console.log(
                "Execution result:",
                result
            );


            setExecutionResult(
                result
            );


        } catch (err) {

            console.error(
                "========== CODE EXECUTION ERROR =========="
            );

            console.error(err);


            setExecutionResult({

                status: "ERROR",

                totalTestCases: 0,

                passedTestCases: 0,

                message:
                    "Unable to execute the code."

            });


        } finally {

            setRunning(false);

        }

    };


    /*
     * ==========================================
     * ACCEPTED → QUIZ
     * ==========================================
     *
     * IMPORTANT:
     *
     * The backend now creates the ACCEPTED
     * submission during code execution.
     *
     * Therefore we DO NOT call
     * createAcceptedSubmission() here.
     *
     * We simply use the submissionId returned
     * by the execution endpoint.
     */

    const handleStartQuiz = async () => {

        if (
            !executionResult ||
            executionResult.status !== "ACCEPTED"
        ) {

            return;

        }


        /*
         * Get the submission created by
         * CodeExecutionController.
         */

        const submissionId =
            executionResult.submissionId;


        if (!submissionId) {

            console.error(
                "Accepted execution did not return submissionId."
            );

            alert(
                "Unable to start the quiz. Submission information is missing."
            );

            return;

        }


        try {

            setStartingQuiz(true);


            /*
             * Get actual logged-in user.
             */

            const userId =
                getLoggedInUserId();


            if (!userId) {

                alert(
                    "Your login session has expired. Please log in again."
                );

                navigate("/login");

                return;

            }


            console.log(
                "Accepted submission ID:",
                submissionId
            );

            console.log(
                "Logged-in user ID:",
                userId
            );


            /*
             * ======================================
             * GENERATE QUIZ
             * ======================================
             *
             * Use the SAME accepted submission.
             */

            const questions =
                await generateQuizQuestions(
                    submissionId,
                    Number(id)
                );


            console.log(
                "Generated quiz questions:",
                questions
            );


            if (
                !questions ||
                questions.length === 0
            ) {

                throw new Error(
                    "No quiz questions were generated."
                );

            }


            /*
             * ======================================
             * OPEN QUIZ
             * ======================================
             */

           navigate(`/quiz?submissionId=${submissionId}`, {
    state: {
        submissionId,
        userId: Number(userId)
    }
});

        } catch (err) {

            console.error(
                "Unable to start quiz:",
                err
            );


            alert(
                err.response?.data?.message || "Unable to start the quiz. Please try again."
            );


        } finally {

            setStartingQuiz(false);

        }

    };


    /*
     * ==========================================
     * LOADING
     * ==========================================
     */

    if (loading) {

        return (

            <div className="problem-details-page">

                <div className="problem-details-container">

                    <div className="problem-details-loading">

                        Loading problem...

                    </div>

                </div>

            </div>

        );

    }


    /*
     * ==========================================
     * ERROR
     * ==========================================
     */

    if (
        error ||
        !problem
    ) {

        return (

            <div className="problem-details-page">

                <div className="problem-details-container">

                    <div className="problem-details-error">

                        {
                            error ||
                            "Problem not found."
                        }

                    </div>

                </div>

            </div>

        );

    }


    /*
     * ==========================================
     * PAGE
     * ==========================================
     */

    return (

        <div className="problem-details-page">


            <ProblemBackButton />


            <div className="problem-details-container">


                <div className="problem-details-top">

                    <div>

                        <span className="problem-details-page-label">

                            ALGOARENA / PROBLEMS

                        </span>


                        <h1>

                            {canSolve ? "Solve Problem" : "Problem Details"}

                        </h1>

                    </div>


                    <span className="problem-details-id">

                        Problem #{problem.id}

                    </span>

                </div>


                <div className="problem-details-workspace">


                    <div className="problem-details-left">

                        <ProblemDescription
                            problem={problem}
                        />

                    </div>


                    <div className="problem-details-right">

                        {canSolve ? <div className="code-workspace">


                            <LanguageSelector

                                language={language}
                                languages={problem.languages}
                                disabled={running}

                                setLanguage={
                                    changeLanguage
                                }

                            />


                            <CodeEditor

                                code={code}

                                setCode={setCode}

                                language={language}

                                onSubmit={
                                    handleSubmit
                                }

                                running={running}
                                tracking={tracking}

                            />


                            <ExecutionResult

                                result={
                                    executionResult
                                }

                            />


                        </div> : (
                            <section className="problem-solve-gate" aria-live="polite">
                                <LockKeyhole size={28} aria-hidden="true" />
                                {session.status === 'checking' ? <p>Checking your login...</p> : session.status === 'error' ? (
                                    <>
                                        <h2>Unable to check your login</h2>
                                        <p>You can keep reading the problem. Try again to unlock the editor.</p>
                                        <button className="problem-login-button" onClick={session.retry}>Try again</button>
                                    </>
                                ) : (
                                    <>
                                        <span className="problem-gate-label">READY TO SOLVE?</span>
                                        <h2>Log in to start coding</h2>
                                        <p>Explore the problem freely. Sign in to write your solution, run test cases, and save your progress.</p>
                                        <Link className="problem-login-button" to={loginUrl}>Log in to solve <span aria-hidden="true">→</span></Link>
                                        <Link className="problem-register-link" to={`/register?redirect=${encodeURIComponent(`/problems/${id}`)}`}>New here? Create an account</Link>
                                    </>
                                )}
                            </section>
                        )}
                    </div>


                </div>

            </div>


            {
                canSolve && (
                    running ||
                    executionResult
                ) && (

                    <ExecutionResultModal

                        result={
                            executionResult
                        }

                        loading={
                            running ||
                            startingQuiz
                        }


                        onClose={() => {

                            if (!startingQuiz) {

                                setRunning(false);

                                setExecutionResult(
                                    null
                                );

                            }

                        }}


                        onStartQuiz={
                            handleStartQuiz
                        }

                    />

                )
            }


        </div>

    );

}


export default ProblemDetails;

