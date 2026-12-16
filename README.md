# AlgoArena

A React + Express + MongoDB coding practice app. Solve JavaScript problems, answer conceptual questions, and track progress. Gemini can analyze your actual implementation and grade your explanations. Hindsight integration is deferred.

## Run locally

Use Node.js **22.13+** (Node 22 LTS is recorded in `.nvmrc`). From the repository root:

```sh
npm install
npm run dev
```

Open **http://127.0.0.1:5173**. The API runs on `127.0.0.1:8080` and Vite proxies `/api` requests. Register an account to begin. No Java, Maven, MySQL, Docker, or separately installed MongoDB is needed for local development.

The first backend start downloads a MongoDB binary (internet required). It starts a real MongoDB process using WiredTiger, with persistent data under `algoarena-backend/data/mongodb/`. Subsequent starts reuse the binary and data. Keep a single backend instance running against that directory. Ctrl+C stops both the API and local MongoDB.

To use your own MongoDB or Atlas instance instead, copy `algoarena-backend/.env.example` to `algoarena-backend/.env` and set `MONGODB_URI`. A configured connection failure stops startup; it never silently switches databases.

## AI configuration

The app starts without any API key. In this **practice mode**, it provides five conceptual practice questions, saves answers, and shows a report explicitly marked **ungraded**. It does not invent AI evaluations or mastery scores.

For Gemini analysis, questions, answer evaluation, and personalized feedback, create `algoarena-backend/.env` from its example and set:

```dotenv
GEMINI_API_KEY=your_key_here
GEMINI_MODEL=gemini-2.5-flash
```

Restart the backend after changing configuration. Choose a model available to your account if the default is unavailable. Quizzes retain the mode in which they were created; submit a new solution to begin an AI quiz after enabling Gemini. Provider failures preserve saved work and return a retryable error. No Hindsight setup is required yet.

## Commands

- `npm run dev` — frontend and API with reload.
- `npm start` — build the frontend, then serve the whole app from **http://127.0.0.1:8080**.
- `npm run build` — production frontend build.
- `npm test` — backend integration and JavaScript execution tests (uses an isolated temporary MongoDB).
- `npm run lint` — frontend lint checks.

`PORT` changes the API port. If changing it during development, update the proxy target in `algoarena-frontend/vite.config.js` too. `CLIENT_ORIGIN` controls the allowed browser origin; when using the alternate `http://localhost:5173` address, the default origin allows it. For a separately hosted frontend, set its `VITE_API_URL` and configure server CORS/cookie settings for that deployment.

## Structure

```text
algoarena-frontend/src/      Existing React screens and components
algoarena-backend/server/
  app.js                    Express routes, validation and ownership checks
  auth.js                   HttpOnly session cookies
  database.js               Configured or managed local MongoDB
  models.js                 Mongoose models and numeric API IDs
  data/problems.js          Ten seeded JavaScript problems and test cases
  services/ai.js            Gemini structured outputs and practice questions
  services/learning.js      Quiz generation, evaluation and cached reports
  services/execution.js     Bounded JavaScript child-process execution
  services/dashboard.js     Progress and recommendations
algoarena-backend/test/      Integration and runner tests
legacy/spring-backend/       Original Java backend, retained for reference
```

## Migration notes

The active backend is entirely JavaScript. Common API paths and numeric IDs remain compatible with the React screens. MongoDB replaces MySQL; existing MySQL records are **not** imported. Seeded problems include descriptions, JavaScript starter functions, public examples, hidden tests, and learning hints. Problems 6 and 10 support in-place array mutation and linked-list inputs respectively. Failed as well as accepted submissions are saved; solved counts deduplicate accepted problems.

Passwords are BCrypt-hashed; random session tokens are hashed in MongoDB and sent through HttpOnly cookies. The server derives account ownership from the session rather than trusting frontend user IDs. Old localStorage login records from the Java app do not establish a session: log in again. Quizzes can resume after a refresh and final reports are cached.

## Execution and deployment

The built-in runner is for **your own local development submissions**. It uses a separate Node process, restricted permissions, a VM context, time/memory/output limits, and no inherited environment. Node VM/permission controls are not a secure sandbox for hostile code. Before a public deployment, use a dedicated isolated judge service. `ENABLE_LOCAL_EXECUTION=false` disables execution; it defaults off when `NODE_ENV=production`.

For production, supply `MONGODB_URI`, configure HTTPS and the allowed origin, and run the API behind your hosting platform. The Dockerfile uses Node rather than Java and must be built from the repository root:

```sh
docker build -f algoarena-backend/Dockerfile -t algoarena .
```

The container requires an external MongoDB URI. Gemini is optional. It disables local code execution by default.
