import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import logoMark from '../../../assets/algoarena-logo.svg';
import API_URL, { apiFetch } from '../../../config/api';
import { getLoggedInUser } from '../../../services/authUtils';
import AuthModal from '../../auth/AuthModal/AuthModal';
import BubbleMenu from '../../navigation/BubbleMenu/BubbleMenu';
import './Navbar.css';

export default function Navbar() {
    const navigate = useNavigate();
    const [authUser, setAuthUser] = useState(getLoggedInUser);
    const [isAuthOpen, setIsAuthOpen] = useState(false);
    const [error, setError] = useState('');
    useEffect(() => {
        const refresh = () => setAuthUser(getLoggedInUser());
        window.addEventListener('authChanged', refresh);
        window.addEventListener('storage', refresh);
        return () => { window.removeEventListener('authChanged', refresh); window.removeEventListener('storage', refresh); };
    }, []);
    const loginSuccess = user => {
        localStorage.setItem('algoarenaUser', JSON.stringify(user));
        localStorage.setItem('userId', String(user.userId));
        window.dispatchEvent(new Event('authChanged'));
        setIsAuthOpen(false);
    };
    async function logout() {
        try {
            const response = await apiFetch(`${API_URL}/api/users/logout`, { method: 'POST' });
            if (!response.ok) throw new Error('Logout failed. Please try again.');
            localStorage.removeItem('algoarenaUser');
            localStorage.removeItem('userId');
            window.dispatchEvent(new Event('authChanged'));
            setError('');
            navigate('/', { replace: true });
        } catch { setError('Unable to log out. Please try again.'); }
    }
    const items = [
        { label: 'Home', href: '/', rotation: -7, hoverStyles: { bgColor: '#14243c' } },
        { label: 'Problems', href: '/problems', rotation: 7, hoverStyles: { bgColor: '#089868' } },
        { label: 'Dashboard', href: authUser ? '/dashboard' : '/login?redirect=%2Fdashboard', rotation: -5, hoverStyles: { bgColor: '#5b6472' } },
        authUser
            ? { label: 'Log out', onClick: logout, rotation: 5, className: 'bubble-account-action', hoverStyles: { bgColor: '#a63850' } }
            : { label: 'Sign in', onClick: () => setIsAuthOpen(true), rotation: 5, hoverStyles: { bgColor: '#14243c' } },
    ];
    return <>
        <nav className="navbar" aria-label="Main navigation"><div className="navbar-inner">
            <Link to="/" className="navbar-logo" aria-label="AlgoArena home">
                <img className="navbar-logo-mark" src={logoMark} alt="" width="40" height="40" />
                <span className="navbar-logo-wordmark">Algo<span>Arena</span></span>
            </Link>
            <div className="navbar-account-tools">
                {authUser ? <div className="navbar-profile" title={authUser.name}>
                    <div className="navbar-avatar" aria-label={`Signed in as ${authUser.name}`}>{authUser.name?.charAt(0).toUpperCase()}</div>
                    <span className="navbar-profile-name">{authUser.name}</span>
                </div> : <button className="navbar-login" onClick={() => setIsAuthOpen(true)}>Login</button>}
                <BubbleMenu items={items} menuAriaLabel="Toggle account navigation" animationDuration={0.5} staggerDelay={0.08} />
            </div>
        </div></nav>
        {error && <div className="navbar-action-error" role="alert">{error}</div>}
        <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} onLoginSuccess={loginSuccess} />
    </>;
}
