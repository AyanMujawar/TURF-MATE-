import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  return (
    <nav className="navbar">
      <div className="navbar-brand">
        <Link to="/home">
          <span className="brand-icon">⚽</span>
          <span className="brand-name">Turf<span className="brand-accent">Mate</span></span>
        </Link>
      </div>
      <div className="navbar-right">
        {user && (
          <>
            <span className="user-email">{user.email}</span>
            <button className="btn-outline-sm" onClick={handleSignOut}>Sign Out</button>
          </>
        )}
      </div>
    </nav>
  );
}
