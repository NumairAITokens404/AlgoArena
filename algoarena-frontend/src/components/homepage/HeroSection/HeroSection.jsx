import { Link } from 'react-router-dom';
import { ArrowRight, ArrowDownRight } from 'lucide-react';
import AttemptPreview from './AttemptPreview';
import './HeroSection.css';

export default function HeroSection() {
    return <section className="hero-section" data-shard-mode="dark">
        <div className="hero-container">
            <div className="hero-content">
                <div className="hero-label"><span>AlgoArena</span> A little practice. A deeper understanding.</div>
                <h1 className="hero-title">Accepted is only<br />the <em>beginning.</em></h1>
                <p className="hero-description">Writing code is one thing. Knowing why it works is another. Solve real problems, explain your thinking, and turn every attempt into a step forward.</p>
                <div className="hero-actions"><Link to="/problems" className="hero-primary-button">Find your next problem <ArrowRight size={17} /></Link><a className="hero-secondary-button" href="#walkthrough">See how it works <ArrowDownRight size={16} /></a></div>
                <dl className="hero-stats"><div><dt>Problems to explore</dt><dd>30</dd></div><div><dt>Concepts to build</dt><dd>8</dd></div><div><dt>One goal</dt><dd className="hero-stat-serif">Understand better.</dd></div></dl>
                <p className="hero-footnote">Browse freely. Sign in when you’re ready to solve.</p>
            </div>
            <AttemptPreview />
        </div>
    </section>;
}
