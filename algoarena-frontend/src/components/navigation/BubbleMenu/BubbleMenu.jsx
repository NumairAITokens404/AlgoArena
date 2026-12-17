import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, ArrowUpRight } from 'lucide-react';
import './BubbleMenu.css';

export default function BubbleMenu({ items, menuAriaLabel = 'Toggle navigation', animationDuration = 0.5, staggerDelay = 0.08 }) {
    const location = useLocation();
    const [openAt, setOpenAt] = useState(null);
    const open = openAt === location.key;
    const root = useRef(null);
    const toggle = useRef(null);
    const panelId = useId();
    useEffect(() => {
        if (!open) return;
        root.current?.querySelector('.bubble-item')?.focus();
        const outside = event => { if (!root.current?.contains(event.target)) setOpenAt(null); };
        const escape = event => {
            if (event.key === 'Escape') { setOpenAt(null); toggle.current?.focus(); }
        };
        document.addEventListener('pointerdown', outside);
        document.addEventListener('keydown', escape);
        return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
    }, [open]);
    return (
        <div className="bubble-menu" ref={root} onBlur={event => {
            if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpenAt(null);
        }}>
            <button ref={toggle} className={`bubble-toggle ${open ? 'is-open' : ''}`} type="button"
                aria-label={menuAriaLabel} aria-expanded={open} aria-controls={panelId}
                onClick={() => setOpenAt(open ? null : location.key)}>
                <span>Menu</span>{open ? <X size={19} aria-hidden="true" /> : <Menu size={19} aria-hidden="true" />}
            </button>
            {open && <nav id={panelId} className="bubble-panel" aria-label="Quick navigation">
                <div className="bubble-panel-heading"><span>EXPLORE THE ARENA</span><span aria-hidden="true">↗</span></div>
                <div className="bubble-items">
                    {items.map((item, index) => {
                        const props = {
                            className: `bubble-item ${item.className || ''}`,
                            'aria-label': item.ariaLabel || item.label,
                            style: { '--rotation': `${item.rotation || 0}deg`, '--hover-bg': item.hoverStyles?.bgColor || '#3b82f6', '--hover-color': item.hoverStyles?.textColor || '#ffffff', '--delay': `${index * staggerDelay}s`, '--duration': `${animationDuration}s` },
                            onClick: event => { setOpenAt(null); item.onClick?.(event); },
                        };
                        const content = <><span>{item.label}</span><ArrowUpRight size={19} aria-hidden="true" /></>;
                        return item.href
                            ? <Link key={item.label} to={item.href} {...props}>{content}</Link>
                            : <button key={item.label} type="button" {...props}>{content}</button>;
                    })}
                </div>
                <p className="bubble-panel-footer">Code. Understand. Level up.</p>
            </nav>}
        </div>
    );
}
