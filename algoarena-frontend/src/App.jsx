import { BrowserRouter, Routes, Route } from "react-router-dom";

import Navbar from "./components/homepage/Navbar/Navbar";

import Home from "./pages/Home/Home";
import Problems from "./pages/Problems/Problems";
import ProblemDetails from "./pages/ProblemDetails/ProblemDetails";
import Dashboard from "./pages/Dashboard/Dashboard";
import Login from "./pages/Login/Login";
import Register from "./pages/Register/Register";
import QuizPage from "./components/quiz/QuizPage";
import FinalFeedbackPage from "./pages/FinalFeedback/FinalFeedback";

import GraphiteBackground from "./components/homepage/HeroSection/GraphiteBackground";
import "./theme.css";
import "./permanent-dark.css";
import "./readability.css";

function App() {

    return (
        <BrowserRouter>
            <div className="app-shell">
            <GraphiteBackground />
            <div className="app-content">

            {/* 
             * GLOBAL NAVBAR
             *
             * This stays visible on every route.
             */}
            <Navbar />

            <Routes>

                {/* Home */}
                <Route
                    path="/"
                    element={<Home />}
                />

                {/* Problems */}
                <Route
                    path="/problems"
                    element={<Problems />}
                />

                {/* Problem Details */}
                <Route
                    path="/problems/:id"
                    element={<ProblemDetails />}
                />

                {/* Dashboard */}
                <Route
                    path="/dashboard"
                    element={<Dashboard />}
                />

                {/* Understanding Quiz */}
                <Route
                    path="/quiz"
                    element={<QuizPage />}
                />

                {/* Final Feedback */}
                <Route
                    path="/feedback"
                    element={<FinalFeedbackPage />}
                />

                {/* Keep this because your current QuizPage
                    navigates to /final-feedback */}
                <Route
                    path="/final-feedback"
                    element={<FinalFeedbackPage />}
                />

                {/* Existing login page */}
                <Route
                    path="/login"
                    element={<Login />}
                />

                {/* Existing register page */}
                <Route
                    path="/register"
                    element={<Register />}
                />

            </Routes>

        </div>
            </div>
        </BrowserRouter>
    );
}

export default App;