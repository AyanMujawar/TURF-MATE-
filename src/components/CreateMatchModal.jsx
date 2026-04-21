import React, { useState } from 'react';
import { supabase } from '../supabaseClient';
import { useNavigate } from 'react-router-dom';

// Generate hourly time slots from 6 AM to 10 PM for today
function getTodaySlots() {
  const slots = [];
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (let h = 6; h <= 22; h++) {
    const slot = new Date(today);
    slot.setHours(h, 0, 0, 0);
    slots.push({ date: slot, isPast: slot <= now });
  }
  return slots;
}

function formatSlot(date) {
  return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}

export default function CreateMatchModal({ turf, userId, onClose, onSuccess, onError }) {
  const [matchType, setMatchType] = useState('5v5');
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [skill, setSkill] = useState(3);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const maxPlayers = matchType === '5v5' ? 10 : 14;
  const slots = getTodaySlots();

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!selectedSlot) {
      onError('Please select a time slot.');
      return;
    }
    setLoading(true);

    // Step 1: Create the match
    const { data: matchData, error: matchError } = await supabase
      .from('matches')
      .insert({
        turf_id: turf.id,
        created_by: userId,
        match_type: matchType,
        max_players: maxPlayers,
        status: 'open',
        start_time: selectedSlot.toISOString(),
      })
      .select()
      .single();

    if (matchError) {
      onError('Failed to create match: ' + matchError.message);
      setLoading(false);
      return;
    }

    // Step 2: Auto-join creator into match_players
    const { error: joinError } = await supabase
      .from('match_players')
      .insert({
        match_id: matchData.id,
        user_id: userId,
        skill,
        team: null,
      });

    if (joinError && !joinError.message?.includes('unique')) {
      // Non-duplicate error → warn but don't fail the whole flow
      console.warn('Auto-join failed:', joinError.message);
    }

    onSuccess('⚽ Match created! You are in the squad.', matchData.id);
    setLoading(false);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Create Match</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="modal-turf-info">
          <span>🏟️ {turf.name}</span>
          <span>📍 {turf.location}</span>
        </div>

        <form onSubmit={handleCreate} className="modal-form">
          {/* Step 1: Match Type */}
          <div className="form-group">
            <label>Match Type</label>
            <div className="match-type-picker">
              {['5v5', '7v7'].map((type) => (
                <button
                  key={type}
                  type="button"
                  className={`type-btn ${matchType === type ? 'active' : ''}`}
                  onClick={() => setMatchType(type)}
                >
                  <span className="type-icon">{type === '5v5' ? '👥' : '👨‍👩‍👧‍👦'}</span>
                  <span className="type-label">{type}</span>
                  <span className="type-sub">{type === '5v5' ? '10 players' : '14 players'}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Step 2: Time Slot */}
          <div className="form-group">
            <label>Select Time Slot — Today</label>
            <div className="slot-grid">
              {slots.map((s) => (
                <button
                  key={s.date.toISOString()}
                  type="button"
                  disabled={s.isPast}
                  className={`slot-btn ${selectedSlot?.toISOString() === s.date.toISOString() ? 'active' : ''} ${s.isPast ? 'past' : ''}`}
                  onClick={() => setSelectedSlot(s.date)}
                >
                  {formatSlot(s.date)}
                </button>
              ))}
            </div>
          </div>

          {/* Step 3: Your Skill Level */}
          <div className="form-group">
            <label>Your Skill Level — {skill} / 5</label>
            <input
              type="range"
              min={1}
              max={5}
              value={skill}
              onChange={(e) => setSkill(Number(e.target.value))}
              className="skill-slider"
            />
            <div className="skill-labels">
              <span>Beginner</span>
              <span>Expert</span>
            </div>
          </div>

          <div className="match-info-box">
            <p>Max Players: <strong>{maxPlayers}</strong></p>
            {selectedSlot && <p>Time: <strong>{formatSlot(selectedSlot)}</strong></p>}
            <p>Teams auto-balance when full · You join automatically as creator</p>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={loading || !selectedSlot}>
              {loading ? 'Creating...' : 'Create & Join Match'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
