import React, { useState } from 'react';
import { supabase } from '../supabaseClient';

// Generate hourly time slots 6AM–10PM for today
function getTodaySlots() {
  const slots = [];
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (let h = 6; h <= 22; h++) {
    const slot = new Date(today);
    slot.setHours(h, 0, 0, 0);
    slots.push({ start: slot, end: new Date(slot.getTime() + 60 * 60 * 1000), isPast: slot <= now });
  }
  return slots;
}

function formatSlot(date) {
  return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}

export default function BookingModal({ turf, userId, onClose, onSuccess, onError }) {
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [duration, setDuration] = useState(1); // hours
  const [loading, setLoading] = useState(false);

  const slots = getTodaySlots();

  const handleBook = async (e) => {
    e.preventDefault();
    if (!selectedSlot) {
      onError('Please select a time slot.');
      return;
    }
    setLoading(true);

    const startTime = selectedSlot.start;
    const endTime = new Date(startTime.getTime() + duration * 60 * 60 * 1000);

    const { error } = await supabase.from('bookings').insert({
      turf_id: turf.id,
      user_id: userId,
      start_time: startTime.toISOString(),
      end_time: endTime.toISOString(),
    });

    if (error) {
      // DB unique constraint violation = double booking
      if (error.code === '23505' || error.message?.toLowerCase().includes('unique') || error.message?.toLowerCase().includes('conflict')) {
        onError('❌ This slot is already booked. Choose a different time.');
      } else {
        onError('Booking failed: ' + error.message);
      }
    } else {
      onSuccess(`✅ "${turf.name}" booked for ${formatSlot(startTime)} – ${formatSlot(endTime)}`);
    }
    setLoading(false);
  };

  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Book a Slot</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="modal-turf-info">
          <span>🏟️ {turf.name}</span>
          <span className="turf-price-sm">₹{turf.price_per_hour}/hr</span>
        </div>

        <form onSubmit={handleBook} className="modal-form">
          <div className="form-group">
            <label>Date</label>
            <div className="date-display">{today}</div>
          </div>

          <div className="form-group">
            <label>Select Time Slot</label>
            <div className="slot-grid">
              {slots.map((s) => (
                <button
                  key={s.start.toISOString()}
                  type="button"
                  disabled={s.isPast}
                  className={`slot-btn ${selectedSlot?.start.toISOString() === s.start.toISOString() ? 'active' : ''} ${s.isPast ? 'past' : ''}`}
                  onClick={() => setSelectedSlot(s)}
                >
                  {formatSlot(s.start)}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label>Duration</label>
            <div className="duration-picker">
              {[1, 2, 3].map((h) => (
                <button
                  key={h}
                  type="button"
                  className={`duration-btn ${duration === h ? 'active' : ''}`}
                  onClick={() => setDuration(h)}
                >
                  {h}hr
                </button>
              ))}
            </div>
          </div>

          {selectedSlot && (
            <div className="match-info-box">
              <p>Slot: <strong>{formatSlot(selectedSlot.start)} – {formatSlot(new Date(selectedSlot.start.getTime() + duration * 3600000))}</strong></p>
              <p>Cost: <strong>₹{turf.price_per_hour * duration}</strong></p>
            </div>
          )}

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={loading || !selectedSlot}>
              {loading ? 'Booking...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
