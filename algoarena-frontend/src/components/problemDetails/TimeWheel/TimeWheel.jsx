import './TimeWheel.css';
const pad = value => String(value).padStart(2, '0');
function DurationColumn({ value, label, count }) {
    return <div className="tw-duration-column" aria-hidden="true">
        <div className="tw-duration-digits" key={value}>
            {[-2, -1, 0, 1, 2].map(offset => <span key={offset} className={offset === 0 ? 'tw-current' : ''}>{pad((value + offset + count) % count)}</span>)}
        </div>
        <span className="tw-duration-unit">{label}</span>
    </div>;
}
export default function TimeWheel({ seconds = 0 }) {
    const elapsed = Math.max(0, Math.floor(Number(seconds) || 0));
    const hours = Math.floor(elapsed / 3600);
    const minutes = Math.floor(elapsed / 60) % 60;
    const remainder = elapsed % 60;
    return <div className="solving-time-wheel">
        <div className="tw-duration-heading"><span className="tw-live-dot" />Solving time</div>
        <div className="time-wheel" role="timer" aria-live="off" aria-label={`Elapsed solving time: ${hours} hours, ${minutes} minutes, ${remainder} seconds`}>
            <div className="tw-selection" />
            <DurationColumn value={hours} label="hours" count={Math.max(100, hours + 3)} />
            <span className="tw-colon" aria-hidden="true">:</span>
            <DurationColumn value={minutes} label="min" count={60} />
            <span className="tw-colon" aria-hidden="true">:</span>
            <DurationColumn value={remainder} label="sec" count={60} />
        </div>
        <p>Time since this attempt started · resets on reload</p>
    </div>;
}
