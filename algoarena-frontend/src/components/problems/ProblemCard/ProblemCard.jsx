import { Link } from 'react-router-dom';
import './ProblemCard.css';
export default function ProblemCard({ problem }) {
    return <Link className="problem-card" to={`/problems/${problem.id}`}>
        <div className="problem-row-title">
            <span className="problem-row-number">{String(problem.id).padStart(2, '0')}</span>
            <div><h3>{problem.title}</h3><span className="problem-row-concept">{problem.concept}</span></div>
        </div>
        <span className={`problem-difficulty ${problem.difficulty.toLowerCase()}`}>{problem.difficulty}</span>
        <span className="problem-row-open" aria-hidden="true">View problem ↗</span>
    </Link>;
}
