import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';

function formatTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}

export default function TurfMatchesModal({ turf, userId, onClose }) {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetchTurfMatches();
  }, [turf.id]);

  const fetchTurfMatches = async () => {
    // Today's date range
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const { data, error } = await supabase
      .from('matches')
      .select('*')
      .eq('turf_id', turf.id)
      .neq('status', 'cancelled');

    if (!error) setMatches(data || []);
    setLoading(false);
  };

  const handleGoToMatch = (matchId) => {
    onClose();
    navigate(`/match/${matchId}`);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>Matches on This Turf</h2>
            <p className="modal-sub">🏟️ {turf.name} · {turf.location}</p>
          </div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        {loading ? (
          <div className="loading-screen" style={{ minHeight: 120 }}>
            <div className="spinner"></div>
          </div>
        ) : matches.length === 0 ? (
          <div className="empty-state">No matches scheduled on this turf today.</div>
        ) : (
          <ul className="turf-match-list">
            {matches.map((m) => (
              <li key={m.id} className="turf-match-item" onClick={() => handleGoToMatch(m.id)}>
                <div className="tmi-left">
                  <span className="match-type-pill">{m.match_type}</span>
                  {m.start_time && (
                    <span className="tmi-time">🕐 {formatTime(m.start_time)}</span>
                  )}
                </div>
                <div className="tmi-right">
                  <span className={`match-pill ${m.status === 'full' ? 'pill-full' : 'pill-open'}`}>
                    {m.status === 'full' ? 'Full' : 'Open'}
                  </span>
                  <span className="tmi-arrow">→</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
