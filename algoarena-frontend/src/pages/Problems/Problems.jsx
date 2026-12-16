import { useEffect, useState } from "react";

import ProblemCard from "../../components/problems/ProblemCard/ProblemCard";
import ProblemFilters from "../../components/problems/ProblemFilters/ProblemFilters";

import { getAllProblems } from "../../services/problemService";

import "./Problems.css";

function Problems({ onRequireLogin }) {

    const [search, setSearch] = useState("");
    const [difficulty, setDifficulty] = useState("ALL");
    const [concept, setConcept] = useState("ALL");

    const [problems, setProblems] = useState([]);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [reload, setReload] = useState(0);


    useEffect(() => {
        const controller = new AbortController();
        let retryTimer;
        async function fetchProblems() {
            for (let attempt = 0; attempt < 5; attempt++) {
                try {
                    const data = await getAllProblems({ signal: controller.signal });
                    if (controller.signal.aborted) return;
                    setProblems(data);
                    setError("");
                    setLoading(false);
                    return;
                } catch (err) {
                    if (controller.signal.aborted) return;
                    const transient = !err.response || [502, 503, 504].includes(err.response.status);
                    if (!transient || attempt === 4) {
                        setError("Unable to load problems.");
                        setLoading(false);
                        return;
                    }
                    // Vite can be ready before the API has started MongoDB and seeded problems.
                    await new Promise(resolve => {
                        retryTimer = setTimeout(resolve, 500 * 2 ** attempt);
                        controller.signal.addEventListener('abort', resolve, { once: true });
                    });
                }
            }
        }
        void fetchProblems();
        return () => { controller.abort(); clearTimeout(retryTimer); };
    }, [reload]);


    const filteredProblems =
        problems.filter((problem) => {

            const matchesSearch =
                problem.title
                    .toLowerCase()
                    .includes(
                        search.toLowerCase()
                    );

            const matchesDifficulty =
                difficulty === "ALL" ||
                problem.difficulty === difficulty;

            const matchesConcept =
                concept === "ALL" ||
                problem.concept.toUpperCase() === concept;

            return (
                matchesSearch &&
                matchesDifficulty &&
                matchesConcept
            );

        });


    return (

        <div className="problems-page">

            <main className="problems-main">

                <section className="problems-header">

                    <span className="section-label">
                        PRACTICE
                    </span>

                    <h1>
                        Coding Problems
                    </h1>

                    <p>
                        Solve problems, strengthen your concepts,
                        and build a deeper understanding of your code.
                    </p>

                </section>


                <section className="problems-section">

                    <ProblemFilters
                        search={search}
                        setSearch={setSearch}
                        difficulty={difficulty}
                        setDifficulty={setDifficulty}
                        concept={concept}
                        setConcept={setConcept}
                    />


                    {loading ? (

                        <div className="no-problems">

                            <h3>
                                Loading problems...
                            </h3>

                        </div>

                    ) : error ? (

                        <div className="no-problems">

                            <h3>
                                {error}
                            </h3>

                            <p>
                                The server may still be starting. Try loading the problems again.
                            </p>
                            <button className="problems-retry-button" onClick={() => {
                                setLoading(true);
                                setError("");
                                setReload(value => value + 1);
                            }}>Try again</button>

                        </div>

                    ) : (

                        <>

                            <div className="problems-result-header">

                                <span>
                                    {filteredProblems.length} Problems
                                </span>

                            </div>


                            {filteredProblems.length > 0 ? (

                                <div className="problems-grid">

                                    {filteredProblems.map(
                                        (problem) => (

                                            <ProblemCard
                                                key={problem.id}
                                                problem={problem}
                                                onRequireLogin={
                                                    onRequireLogin
                                                }
                                            />

                                        )
                                    )}

                                </div>

                            ) : (

                                <div className="no-problems">

                                    <h3>
                                        No problems found
                                    </h3>

                                    <p>
                                        Try changing your search or filters.
                                    </p>

                                </div>

                            )}

                        </>

                    )}

                </section>

            </main>

        </div>
    );
}

export default Problems;