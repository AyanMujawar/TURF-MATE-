import React, { useEffect, useState, useCallback } from 'react';
import { supabase } from '../supabaseClient';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import BookingModal from '../components/BookingModal';
import CreateMatchModal from '../components/CreateMatchModal';
import TurfMatchesModal from '../components/TurfMatchesModal';
import MatchCard from '../components/MatchCard';

export default function Home() {
  const { user } = useAuth();
  const [turfs, setTurfs] = useState([]);
  const [matches, setMatches] = useState([]);
  const [loadingTurfs, setLoadingTurfs] = useState(true);
  const [loadingMatches, setLoadingMatches] = useState(true);
  const [toast, setToast] = useState(null);

  // Modal state
  const [bookingTurf, setBookingTurf] = useState(null);
  const [createMatchTurf, setCreateMatchTurf] = useState(null);
  const [viewMatchesTurf, setViewMatchesTurf] = useState(null);

  useEffect(() => {
    fetchTurfs();
    fetchTodayMatches();
  }, []);

  const fetchTurfs = async () => {
    const { data } = await supabase.from('turfs').select('*').order('name');
    setTurfs(data || []);
    setLoadingTurfs(false);
  };

  const fetchTodayMatches = async () => {
    const { data, error } = await supabase
      .from('matches')
      .select('*, turfs(name, location)')
      .eq('status', 'open');

    setMatches(data || []);
    setLoadingMatches(false);
  };

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  // After creating match, navigate to it and refresh
  const handleMatchCreated = (msg, matchId) => {
    showToast(msg);
    setCreateMatchTurf(null);
    fetchTodayMatches();
    if (matchId) {
      // Small delay so toast is visible, then navigate
      setTimeout(() => {
        window.location.href = `/match/${matchId}`;
      }, 800);
    }
  };

  return (
    <div className="app-layout">
      <Navbar />
      {toast && <div className={`toast toast-${toast.type}`}>{toast.msg}</div>}

      <main className="main-content">
        {/* Hero */}
        <section className="hero-section">
          <div className="hero-text">
            <h1>Find Your <span className="brand-accent">Perfect Turf</span></h1>
            <p>Book slots, create matches, and play with your crew</p>
          </div>
        </section>

        {/* ── Turfs Section ── */}
        <section className="section">
          <div className="section-header">
            <h2>Available Turfs</h2>
            <span className="section-badge">{turfs.length} venues</span>
          </div>

          {loadingTurfs ? (
            <div className="loading-grid">
              {[1, 2, 3].map((i) => <div key={i} className="card-skeleton"></div>)}
            </div>
          ) : turfs.length === 0 ? (
            <div className="empty-state">No turfs available yet.</div>
          ) : (
            <div className="card-grid">
              {turfs.map((turf) => (
                <div key={turf.id} className="turf-card">
                  <div className="turf-card-header">
                    <div className="turf-icon">🏟️</div>
                    <div className="turf-badge">Open</div>
                  </div>
                  <div className="turf-card-body">
                    <h3 className="turf-name">{turf.name}</h3>
                    <p className="turf-location">📍 {turf.location}</p>
                    <p className="turf-price">₹{turf.price_per_hour} <span>/hr</span></p>
                  </div>
                  <div className="turf-card-actions">
                    <button
                      id={`book-${turf.id}`}
                      className="btn-primary btn-sm"
                      onClick={() => setBookingTurf(turf)}
                    >
                      Book Slot
                    </button>
                    <button
                      id={`match-${turf.id}`}
                      className="btn-secondary btn-sm"
                      onClick={() => setCreateMatchTurf(turf)}
                    >
                      Create Match
                    </button>
                    <button
                      id={`view-${turf.id}`}
                      className="btn-ghost btn-sm"
                      onClick={() => setViewMatchesTurf(turf)}
                    >
                      View Matches
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ── Open Matches Today ── */}
        <section className="section">
          <div className="section-header">
            <h2>Open Matches Today</h2>
            <span className="section-badge">{matches.length} active</span>
          </div>

          {loadingMatches ? (
            <div className="loading-grid">
              {[1, 2].map((i) => <div key={i} className="card-skeleton"></div>)}
            </div>
          ) : matches.length === 0 ? (
            <div className="empty-state">No open matches right now — create one from any turf!</div>
          ) : (
            <div className="card-grid">
              {matches.map((match) => (
                <MatchCard
                  key={match.id}
                  match={match}
                  userId={user.id}
                  onToast={showToast}
                  onRefresh={fetchTodayMatches}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      {/* ── Modals ── */}
      {bookingTurf && (
        <BookingModal
          turf={bookingTurf}
          userId={user.id}
          onClose={() => setBookingTurf(null)}
          onSuccess={(msg) => { showToast(msg); setBookingTurf(null); }}
          onError={(msg) => showToast(msg, 'error')}
        />
      )}

      {createMatchTurf && (
        <CreateMatchModal
          turf={createMatchTurf}
          userId={user.id}
          onClose={() => setCreateMatchTurf(null)}
          onSuccess={handleMatchCreated}
          onError={(msg) => showToast(msg, 'error')}
        />
      )}

      {viewMatchesTurf && (
        <TurfMatchesModal
          turf={viewMatchesTurf}
          userId={user.id}
          onClose={() => setViewMatchesTurf(null)}
        />
      )}
    </div>
  );
}
