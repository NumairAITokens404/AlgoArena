import axios from "axios";
import API_URL from "../config/api";


// ===============================
// Problem API
// ===============================

const PROBLEM_URL =
    `${API_URL}/api/problems`;


// ===============================
// Code Execution API
// ===============================

const CODE_EXECUTION_URL =
    `${API_URL}/api/code-execution`;


// ===============================
// Submission API
// ===============================

const SUBMISSION_URL =
    `${API_URL}/api/submissions`;


// ===============================
// Quiz Question API
// ===============================

const QUIZ_QUESTION_URL =
    `${API_URL}/api/quiz-questions`;


// ===============================
// Get all problems
// ===============================

let catalogRequest;
let cachedCatalog;
// Public descriptions are served with the frontend, without waiting for the API to wake.
// The execution service remains authoritative for authenticated submissions and grading.
export const getAllProblems = async (options = {}) => {
    if (options.signal?.aborted) throw new axios.CanceledError();
    if (!catalogRequest) {
        catalogRequest = axios.get('/problem-catalog.json', { timeout: 8000, withCredentials: false })
            .then(response => {
                if (!Array.isArray(response.data) || !response.data.length || !response.data.every(problem => Number.isInteger(problem.id) && typeof problem.title === 'string' && typeof problem.concept === 'string' && typeof problem.difficulty === 'string')) {
                    throw new Error('Invalid problem catalog');
                }
                return response.data;
            })
            .catch(() => axios.get(PROBLEM_URL, { timeout: 20000 }).then(response => {
                if (!Array.isArray(response.data)) throw new Error('Invalid problem response');
                return response.data;
            }))
            .then(data => { cachedCatalog = data; return data; })
            .catch(error => { catalogRequest = undefined; throw error; });
    }
    const data = await catalogRequest;
    if (options.signal?.aborted) throw new axios.CanceledError();
    return data;
};
export const getCachedProblems = () => cachedCatalog;
export const getProblemById = async id => {
    const catalog = await getAllProblems();
    const problem = catalog.find(item => item.id === Number(id));
    if (!problem) throw new Error('Problem not found.');
    return problem;
};


// ===============================
// Run code
// ===============================

export const runCode = async (
    problemId,
    code
) => {

    const response =
        await axios.post(
            `${CODE_EXECUTION_URL}/run`,
            {
                problemId: Number(problemId),
                code: code
            }
        );

    return response.data;
};


/*
 * Save an already accepted submission.
 *
 * Code execution has already happened,
 * so this method only persists the submission.
 */

export const createAcceptedSubmission = async ({
    userId,
    problemId,
    code,
    language
}) => {

    const response =
        await axios.post(
            SUBMISSION_URL,
            {
                userId: Number(userId),
                problemId: Number(problemId),
                code: code,
                language: language,
                status: "ACCEPTED",
                executionTime: 120
            }
        );

    return response.data;
};


/*
 * Generate the conceptual quiz questions
 * for the accepted submission.
 */

export const generateQuizQuestions = async (
    submissionId,
    problemId
) => {

    const response =
        await axios.post(
            `${QUIZ_QUESTION_URL}/generate`,
            null,
            {
                params: {
                    submissionId:
                        Number(submissionId),

                    problemId:
                        Number(problemId)
                }
            }
        );

    return response.data;
};