import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';

function formatTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}

export default function MatchDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [match, setMatch] = useState(null);
  const [players, setPlayers] = useState([]);
  const [waitlist, setWaitlist] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const [joining, setJoining] = useState(false);
  const [skillInput, setSkillInput] = useState(3);
  const [showSkillPicker, setShowSkillPicker] = useState(false);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const fetchMatchData = useCallback(async () => {
    const [{ data: matchData }, { data: playersData }, { data: waitlistData }] = await Promise.all([
      supabase.from('matches').select('*, turfs(name, location)').eq('id', id).single(),
      supabase.from('match_players').select('*').eq('match_id', id).order('skill', { ascending: false }),
      supabase.from('waitlist').select('*').eq('match_id', id),
    ]);

    setMatch(matchData);
    setPlayers(playersData || []);
    setWaitlist(waitlistData || []);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    fetchMatchData();

    // Realtime — reacts to any change on match_players for this match
    const channel = supabase
      .channel(`match-squad-${id}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'match_players',
        filter: `match_id=eq.${id}`,
      }, fetchMatchData)
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [id, fetchMatchData]);

  const handleJoin = async () => {
    setJoining(true);

    // Re-query DB rather than trust stale local state
    const { data: existingPlayer } = await supabase
      .from('match_players')
      .select('id')
      .eq('match_id', id)
      .eq('user_id', user.id)
      .maybeSingle();

    if (existingPlayer) {
      showToast('You are already in this match.', 'error');
      setJoining(false);
      return;
    }

    const { data: existingWait } = await supabase
      .from('waitlist')
      .select('id')
      .eq('match_id', id)
      .eq('user_id', user.id)
      .maybeSingle();

    if (existingWait) {
      showToast('You are already on the waitlist.', 'error');
      setJoining(false);
      return;
    }

    // Fetch current count fresh from DB
    const { count } = await supabase
      .from('match_players')
      .select('*', { count: 'exact', head: true })
      .eq('match_id', id);

    const currentCount = count || 0;

    if (currentCount < match.max_players) {
      const { error } = await supabase.from('match_players').insert({
        match_id: id,
        user_id: user.id,
        skill: skillInput,
        team: null,
      });

      if (error) {
        if (error.code === '23505') {
          showToast('You already joined this match.', 'error');
        } else {
          showToast('Failed to join: ' + error.message, 'error');
        }
      } else {
        showToast('🎉 You joined the match!');
        setShowSkillPicker(false);
        // Trigger team split if now full
        if (currentCount + 1 >= match.max_players) {
          await autoSplitTeams();
        } else {
          await fetchMatchData();
        }
      }
    } else {
      // Match full — add to waitlist
      const { error } = await supabase.from('waitlist').insert({
        match_id: id,
        user_id: user.id,
      });

      if (error) {
        if (error.code === '23505') {
          showToast('You are already on the waitlist.', 'error');
        } else {
          showToast('Failed to join waitlist: ' + error.message, 'error');
        }
      } else {
        showToast('⏳ Added to waitlist!');
        await fetchMatchData();
      }
    }

    setJoining(false);
  };

  const autoSplitTeams = async () => {
    const { data: allPlayers } = await supabase
      .from('match_players')
      .select('*')
      .eq('match_id', id)
      .order('skill', { ascending: false });

    if (!allPlayers || allPlayers.length === 0) return;

    // Snake draft: 1→A, 2→B, 3→B, 4→A, 5→A, 6→B … balances skill
    const teamAssign = ['A', 'B', 'B', 'A']; // repeating pattern
    const updates = allPlayers.map((p, idx) => ({
      id: p.id,
      team: teamAssign[idx % 4] || (idx % 2 === 0 ? 'A' : 'B'),
    }));

    await Promise.all(
      updates.map((u) =>
        supabase.from('match_players').update({ team: u.team }).eq('id', u.id)
      )
    );

    await supabase.from('matches').update({ status: 'full' }).eq('id', id);
    await fetchMatchData();
    showToast('⚡ Teams are balanced! Game on!');
  };

  // ── Loading / Not Found ──
  if (loading) {
    return (
      <div className="app-layout">
        <Navbar />
        <div className="loading-screen"><div className="spinner"></div></div>
      </div>
    );
  }

  if (!match) {
    return (
      <div className="app-layout">
        <Navbar />
        <div className="main-content">
          <div className="empty-state">Match not found.</div>
          <button onClick={() => navigate('/home')} className="btn-secondary" style={{ marginTop: 16 }}>← Back</button>
        </div>
      </div>
    );
  }

  const teamA = players.filter((p) => p.team === 'A');
  const teamB = players.filter((p) => p.team === 'B');
  const unassigned = players.filter((p) => !p.team);
  const isJoined = players.some((p) => p.user_id === user.id);
  const isWaitlisted = waitlist.some((w) => w.user_id === user.id);
  const isFull = players.length >= match.max_players;
  const teamsFormed = teamA.length > 0 && teamB.length > 0;
  const fillPct = Math.min((players.length / match.max_players) * 100, 100);

  const renderPlayer = (p) => (
    <li key={p.id} className="player-item">
      <span className="player-avatar">{p.user_id.slice(0, 2).toUpperCase()}</span>
      <span className="player-id">{p.user_id === user.id ? '👤 You' : p.user_id.slice(0, 8) + '…'}</span>
      <span className="player-skill">⭐ {p.skill}</span>
    </li>
  );

  return (
    <div className="app-layout">
      <Navbar />
      {toast && <div className={`toast toast-${toast.type}`}>{toast.msg}</div>}

      <main className="main-content">
        <button className="btn-back" onClick={() => navigate('/home')}>← Back to Home</button>

        {/* ── Match Header ── */}
        <div className="match-header">
          <div className="match-header-info">
            <div className="match-type-badge">{match.match_type}</div>
            <h1>{match.turfs?.name || 'Unknown Turf'}</h1>
            <p className="match-location">📍 {match.turfs?.location}</p>
            {match.start_time && (
              <p className="match-location" style={{ marginTop: 4 }}>🕐 Today at {formatTime(match.start_time)}</p>
            )}
          </div>
          <div className="match-stats">
            <div className="stat-item">
              <span className="stat-num">{players.length}</span>
              <span className="stat-label">In Squad</span>
            </div>
            <div className="stat-divider">/</div>
            <div className="stat-item">
              <span className="stat-num">{match.max_players}</span>
              <span className="stat-label">Max</span>
            </div>
          </div>
        </div>

        {/* ── Progress Bar ── */}
        <div className="progress-bar-wrap">
          <div className="progress-bar-fill" style={{ width: `${fillPct}%` }}></div>
        </div>
        <p className="progress-label">
          {isFull
            ? '🔴 Match is full — teams auto-balanced'
            : `${match.max_players - players.length} spot${match.max_players - players.length !== 1 ? 's' : ''} remaining`}
        </p>

        {/* ── Join Controls ── */}
        {!isJoined && !isWaitlisted && (
          <>
            {showSkillPicker ? (
              <div className="skill-join-box">
                <label>Your Skill Level — {skillInput} / 5</label>
                <input
                  type="range" min={1} max={5} value={skillInput}
                  onChange={(e) => setSkillInput(Number(e.target.value))}
                  className="skill-slider"
                />
                <div className="skill-labels"><span>Beginner</span><span>Expert</span></div>
                <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
                  <button className="btn-secondary" onClick={() => setShowSkillPicker(false)}>Cancel</button>
                  <button className="btn-primary btn-join" onClick={handleJoin} disabled={joining} style={{ flex: 1 }}>
                    {joining ? 'Joining…' : isFull ? 'Join Waitlist' : '⚡ Confirm Join'}
                  </button>
                </div>
              </div>
            ) : (
              <button
                id="join-match-btn"
                className="btn-primary btn-join"
                onClick={() => setShowSkillPicker(true)}
              >
                {isFull ? 'Join Waitlist' : '⚡ Join Match'}
              </button>
            )}
          </>
        )}
        {isJoined && <div className="status-badge status-joined">✅ You're In the Squad!</div>}
        {isWaitlisted && <div className="status-badge status-wait">⏳ You're on the Waitlist</div>}

        {/* ── Teams or Squad ── */}
        {teamsFormed ? (
          <div className="teams-grid">
            <div className="team-card team-a">
              <h3>🔵 Team A <span className="team-count">({teamA.length})</span></h3>
              <ul className="player-list">{teamA.map(renderPlayer)}</ul>
            </div>
            <div className="team-card team-b">
              <h3>🔴 Team B <span className="team-count">({teamB.length})</span></h3>
              <ul className="player-list">{teamB.map(renderPlayer)}</ul>
            </div>
          </div>
        ) : (
          <div className="squad-card">
            <h3>Squad — {players.length}/{match.max_players}</h3>
            {unassigned.length === 0 ? (
              <p className="empty-state-sm">No players yet. Be the first to join!</p>
            ) : (
              <ul className="player-list">{unassigned.map(renderPlayer)}</ul>
            )}
            {!isFull && (
              <p className="realtime-hint">🔴 Live — Squad updates automatically</p>
            )}
          </div>
        )}

        {/* ── Waitlist ── */}
        {waitlist.length > 0 && (
          <div className="waitlist-card" style={{ marginTop: 16 }}>
            <h3>⏳ Waitlist ({waitlist.length})</h3>
            <ul className="player-list">
              {waitlist.map((w) => (
                <li key={w.id} className="player-item">
                  <span className="player-avatar wait-avatar">{w.user_id.slice(0, 2).toUpperCase()}</span>
                  <span className="player-id">{w.user_id === user.id ? '👤 You' : w.user_id.slice(0, 8) + '…'}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </main>
    </div>
  );
}
