import { useMemo, useState } from 'react';
import ActivityRibbon from './ActivityRibbon';
import './ProgressTracking.css';

export default function ProgressTracking({ history = [] }) {
    const [days, setDays] = useState(30);
    const [selectedDate, setSelectedDate] = useState(null);
    const points = useMemo(() => history.slice(-days), [history, days]);
    const daily = useMemo(() => points.map(point => ({ label: point.date, value: point.solved })), [points]);
    const cumulative = useMemo(() => points.map(point => ({ label: point.date, value: point.totalSolved })), [points]);
    const selected = Math.max(0, selectedDate ? points.findIndex(point => point.date === selectedDate) : points.length - 1);
    const solvedInRange = points.reduce((sum, point) => sum + point.solved, 0);
    const activeDays = points.filter(point => point.solved > 0).length;
    const choose = (_, point) => setSelectedDate(point.label);
    return (
        <section className="progress-tracking" aria-labelledby="progress-tracking-title">
            <div className="progress-tracking-heading">
                <div>
                    <span className="progress-tracking-eyebrow">YOUR LEARNING JOURNEY</span>
                    <h2 id="progress-tracking-title">DSA progress over time</h2>
                    <p>Every first solve counts. Explore a day by hovering, dragging, or using the arrow keys.</p>
                </div>
                <div className="progress-tracking-ranges" role="group" aria-label="Progress date range">
                    {[7, 30, 90].map(range => <button key={range} type="button" aria-pressed={days === range} onClick={() => { setDays(range); setSelectedDate(null); }}>{range} days</button>)}
                </div>
            </div>
            {!points.length ? <p className="progress-tracking-empty">Progress history is unavailable. Refresh the dashboard to try again.</p> : <>
                <p className="progress-tracking-summary"><strong>{solvedInRange}</strong> new problems solved · <strong>{activeDays}</strong> days with a first solve in the last {days} days</p>
                <div className="progress-tracking-charts">
                    <ActivityRibbon data={daily} label="Daily first solves" unit="problems" width="100%" color="#aec4df" index={selected} onIndexChange={choose} rounded={false} showDelta={false} />
                    <ActivityRibbon data={cumulative} label="Total problems solved" unit="problems" width="100%" color="#748cab" index={selected} onIndexChange={choose} showDelta={false} />
                </div>
                {solvedInRange === 0 && <p className="progress-tracking-note">No new solves in this period. Your next accepted solution will appear here.</p>}
                <p className="progress-tracking-note">Dates are in UTC. Repeat submissions of a solved problem are counted once.</p>
            </>}
        </section>
    );
}
