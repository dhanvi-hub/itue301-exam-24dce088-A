import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function NavBar() {
  const { token, role, customer, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const linkClass = (path) =>
    `nav-link ${location.pathname === path ? 'nav-link-active' : ''}`;

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to={token ? '/my-parcels' : '/'} className="brand">
          <span className="brand-badge">SP</span>
          <span>SwiftParcel</span>
        </Link>

        <nav className="nav-links" aria-label="Primary Navigation">
          {!token && (
            <Link to="/" className={linkClass('/')}>
              Login
            </Link>
          )}

          {token && (
            <>
              <Link to="/book" className={linkClass('/book')}>
                Book Parcel
              </Link>
              <Link to="/my-parcels" className={linkClass('/my-parcels')}>
                My Parcels
              </Link>
              {role === 'agent' && (
                <Link to="/agent" className={linkClass('/agent')}>
                  Agent Panel
                </Link>
              )}
            </>
          )}
        </nav>

        {token && (
          <div className="nav-user">
            <span className="user-pill">
              {customer?.name || 'User'} · <strong>{role}</strong>
            </span>
            <button type="button" className="btn btn-outline btn-sm" onClick={handleLogout}>
              Logout
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
