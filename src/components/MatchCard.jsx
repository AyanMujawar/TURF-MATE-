import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';

function formatTime(isoString) {
  if (!isoString) return '';
  return new Date(isoString).toLocaleTimeString('en-IN', {
    hour: '2-digit', minute: '2-digit', hour12: true,
  });
}

export default function MatchCard({ match, userId }) {
  const [playerCount, setPlayerCount] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    fetchCount();
  }, [match.id]);

  const fetchCount = async () => {
    const { count } = await supabase
      .from('match_players')
      .select('*', { count: 'exact', head: true })
      .eq('match_id', match.id);
    setPlayerCount(count || 0);
  };

  const isFull = playerCount >= match.max_players;
  const fillPct = Math.min((playerCount / match.max_players) * 100, 100);

  return (
    <div className="match-card" onClick={() => navigate(`/match/${match.id}`)}>
      {/* Top Row: type pill + live dot */}
      <div className="match-card-top">
        <span className="match-type-pill">{match.match_type}</span>
        <span className={`match-status-dot ${isFull ? 'full' : 'open'}`}></span>
      </div>

      {/* Venue */}
      <h3 className="match-venue">{match.turfs?.name || 'Unknown Turf'}</h3>
      <p className="match-loc">📍 {match.turfs?.location}</p>

      {/* Time */}
      {match.start_time && (
        <p className="match-time">🕐 {formatTime(match.start_time)}</p>
      )}

      {/* Footer: count + status pill */}
      <div className="match-card-footer">
        <div className="players-info">
          <span className="players-count">{playerCount}/{match.max_players}</span>
          <span className="players-label">players</span>
        </div>
        <div className={`match-pill ${isFull ? 'pill-full' : 'pill-open'}`}>
          {isFull ? 'Full' : 'Open — Tap to Join'}
        </div>
      </div>

      {/* Progress bar */}
      <div className="match-progress">
        <div className="match-progress-fill" style={{ width: `${fillPct}%` }}></div>
      </div>
    </div>
  );
}
