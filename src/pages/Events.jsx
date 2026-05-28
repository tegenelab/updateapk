import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ArrowLeft, Calendar, MapPin, Clock, Plus, Loader2, AlertCircle } from 'lucide-react';
import { db, getCachedEvents, isEventsCacheStale } from '../db/db';

const EVENT_CATEGORIES = [
  { value: 'meetup', label: 'Meetup', emoji: '🤝' },
  { value: 'workshop', label: 'Workshop', emoji: '🔧' },
  { value: 'social', label: 'Social', emoji: '🎉' },
  { value: 'tech', label: 'Tech', emoji: '💻' },
  { value: 'education', label: 'Education', emoji: '📚' },
  { value: 'other', label: 'Other', emoji: '📌' },
];

const formatEventDate = (dateStr) => {
  const d = new Date(dateStr);
  const month = d.toLocaleString('en-US', { month: 'short' });
  const day = d.getDate();
  const hours = d.getHours();
  const minutes = d.getMinutes();
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours % 12 || 12;
  return `${month} ${day} · ${h12}:${String(minutes).padStart(2, '0')} ${ampm}`;
};

const EventCard = ({ event, onDelete, currentUserId, onNavigate }) => {
  const cat = EVENT_CATEGORIES.find(c => c.value === event.category);
  const isPast = new Date(event.eventDate) < new Date();
  return (
    <div
      onClick={() => onNavigate('event-detail', { id: event.id })}
      className={`group relative overflow-hidden bg-white border border-brand-surface/60 rounded-2xl cursor-pointer transition-all active:scale-[0.98] ${isPast ? 'opacity-50' : 'hover:shadow-md'}`}
    >
      {/* Category stripe */}
      <div className="h-1.5 w-full bg-gradient-to-r from-accent-green to-emerald-300" />

      <div className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              {cat && (
                <span className="text-[10px] font-bold text-brand-muted flex items-center gap-1 bg-brand-surface/60 px-2 py-0.5 rounded-full">
                  {cat.emoji} {cat.label}
                </span>
              )}
              {isPast && <span className="text-[10px] font-bold text-brand-muted/50">Past</span>}
            </div>
            <h3 className="font-extrabold text-sm text-brand-primary leading-snug line-clamp-1">{event.title}</h3>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[9px] font-extrabold ring-2 ring-white shadow-sm"
              style={{ backgroundColor: event.authorAvatarColor || '#22C55E' }}
            >
              {event.authorName.substring(0, 2).toUpperCase()}
            </div>
          </div>
        </div>

        <p className="text-[11px] text-brand-secondary leading-relaxed line-clamp-2">{event.description}</p>

        <div className="flex items-center gap-3 text-[10px] text-brand-muted font-semibold">
          <span className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            {formatEventDate(event.eventDate)}
          </span>
          {event.location && (
            <span className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" />
              <span className="truncate max-w-[120px]">{event.location}</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export const Events = ({ onNavigate, onShowToast }) => {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  const [showCreate, setShowCreate] = useState(false);

  const [form, setForm] = useState({
    title: '',
    description: '',
    location: '',
    eventDate: '',
    eventTime: '',
    category: 'meetup',
  });
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState('');

  // Pull-to-refresh
  const [pullDistance, setPullDistance] = useState(0);
  const pullStartY = useRef(0);
  const isPulling = useRef(false);
  const scrollRef = useRef(null);
  const MAX_PULL = 80;
  const THRESHOLD = 60;

  const handleTouchStart = (e) => {
    if (scrollRef.current && scrollRef.current.scrollTop <= 0) {
      pullStartY.current = e.touches[0].clientY;
      isPulling.current = true;
    }
  };

  const handleTouchMove = (e) => {
    if (!isPulling.current) return;
    const dy = e.touches[0].clientY - pullStartY.current;
    if (dy > 0) {
      setPullDistance(Math.min(dy * 0.5, MAX_PULL));
    }
  };

  const handleTouchEnd = () => {
    if (!isPulling.current) return;
    isPulling.current = false;
    if (pullDistance >= THRESHOLD) {
      loadEvents();
    }
    setPullDistance(0);
  };

  const loadEvents = async () => {
    try {
      const user = await db.getCurrentUser();
      setCurrentUser(user);
      const list = await db.getEvents();
      setEvents(list);
    } catch (e) {
      console.error("Error loading events:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const cached = getCachedEvents();
    if (cached.length > 0) {
      setEvents(cached);
      setLoading(false);
      if (!isEventsCacheStale()) return;
    }
    loadEvents();
  }, []);

  const handleDelete = async (eventId) => {
    if (!confirm('Delete this event?')) return;
    const res = await db.deleteEvent(eventId);
    if (res.success) {
      onShowToast('Event deleted');
      await loadEvents();
    } else {
      onShowToast(res.message, true);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!form.title.trim() || form.title.length < 5) {
      setFormError('Title must be at least 5 characters');
      return;
    }
    if (!form.description.trim() || form.description.length < 10) {
      setFormError('Description must be at least 10 characters');
      return;
    }
    if (!form.eventDate || !form.eventTime) {
      setFormError('Please select date and time');
      return;
    }

    const eventDate = new Date(`${form.eventDate}T${form.eventTime}`);
    if (eventDate < new Date()) {
      setFormError('Event date must be in the future');
      return;
    }

    setCreating(true);
    const res = await db.createEvent({
      title: form.title,
      description: form.description,
      location: form.location,
      eventDate: eventDate.toISOString(),
      category: form.category,
    });

    setCreating(false);
    if (res.success) {
      db.trackEvent('create_event', { category: form.category });
      onShowToast('Event created!');
      setShowCreate(false);
      setForm({ title: '', description: '', location: '', eventDate: '', eventTime: '', category: 'meetup' });
      await loadEvents();
    } else {
      setFormError(res.message);
    }
  };

  const upcomingEvents = events.filter(e => new Date(e.eventDate) >= new Date());
  const pastEvents = events.filter(e => new Date(e.eventDate) < new Date());

  return (
    <div className="flex flex-col h-full bg-white relative">

      {/* CREATE EVENT OVERLAY */}
      {showCreate && (
        <div className="absolute inset-0 z-50 bg-white flex flex-col animate-fade-in">
          <div className="px-5 pt-4 pb-3 flex items-center justify-between border-b border-brand-surface sticky top-0 bg-white z-10">
            <div className="flex items-center gap-3">
              <button onClick={() => setShowCreate(false)} className="p-2 -ml-2 rounded-full hover:bg-brand-surface text-brand-secondary transition-custom active:scale-90">
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h1 className="text-sm font-bold text-brand-primary">Create Event</h1>
            </div>
          </div>

          <form onSubmit={handleCreate} className="flex-grow overflow-y-auto px-5 py-4 space-y-4 no-scrollbar bg-brand-surface/10">
            {formError && (
              <div className="p-3 bg-accent-red/10 border border-accent-red/20 rounded-2xl text-accent-red text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                {formError}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-brand-secondary px-1">Title</label>
              <input type="text" value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
                placeholder="e.g., Addis Tech Meetup July 2026"
                className="w-full px-4 py-3 bg-white text-sm rounded-2xl border border-brand-surface focus:border-brand-primary text-brand-primary placeholder-brand-muted/65 shadow-sm" />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-brand-secondary px-1">Description</label>
              <textarea rows={3} value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
                placeholder="What is this event about?"
                className="w-full px-4 py-3 bg-white text-sm rounded-2xl border border-brand-surface focus:border-brand-primary text-brand-primary placeholder-brand-muted/65 shadow-sm resize-none" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-brand-secondary px-1">Date</label>
                <input type="date" value={form.eventDate} onChange={e => setForm(p => ({ ...p, eventDate: e.target.value }))}
                  className="w-full px-4 py-3 bg-white text-sm rounded-2xl border border-brand-surface focus:border-brand-primary text-brand-primary shadow-sm" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-brand-secondary px-1">Time</label>
                <input type="time" value={form.eventTime} onChange={e => setForm(p => ({ ...p, eventTime: e.target.value }))}
                  className="w-full px-4 py-3 bg-white text-sm rounded-2xl border border-brand-surface focus:border-brand-primary text-brand-primary shadow-sm" />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-brand-secondary px-1">Location (optional)</label>
              <input type="text" value={form.location} onChange={e => setForm(p => ({ ...p, location: e.target.value }))}
                placeholder="e.g., Bole, Addis Ababa"
                className="w-full px-4 py-3 bg-white text-sm rounded-2xl border border-brand-surface focus:border-brand-primary text-brand-primary placeholder-brand-muted/65 shadow-sm" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-brand-secondary px-1">Category</label>
                <select value={form.category} onChange={e => setForm(p => ({ ...p, category: e.target.value }))}
                  className="w-full px-4 py-3 bg-white text-sm rounded-2xl border border-brand-surface focus:border-brand-primary text-brand-primary shadow-sm">
                  {EVENT_CATEGORIES.map(c => (
                    <option key={c.value} value={c.value}>{c.emoji} {c.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <button type="submit" disabled={creating}
              className="w-full py-3 px-4 bg-brand-primary hover:bg-brand-secondary text-white text-sm font-bold rounded-2xl transition-custom flex items-center justify-center gap-2 active:scale-95 active:opacity-80 disabled:opacity-50 shadow-md">
              {creating ? <><Loader2 className="w-4 h-4 animate-spin" /> Creating...</> : <><Calendar className="w-4 h-4" /> Create Event</>}
            </button>
          </form>
        </div>
      )}

      {/* MAIN EVENTS VIEW */}
      <div className="px-5 pt-4 pb-3 flex items-center gap-3 border-b border-brand-surface sticky top-0 bg-white z-10 safe-top">
        <button onClick={() => onNavigate('feed')} className="p-2 -ml-2 rounded-full hover:bg-brand-surface text-brand-secondary transition-custom active:scale-90">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-sm font-bold text-brand-primary">Events</h1>
          <p className="text-[9px] text-brand-muted font-semibold">{events.length} event{events.length !== 1 ? 's' : ''} in Addis</p>
        </div>
      </div>

      <div
        ref={scrollRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="flex-grow overflow-y-auto no-scrollbar bg-brand-surface/10"
      >
        {pullDistance > 0 && (
          <div
            className="flex items-center justify-center transition-all"
            style={{ height: pullDistance, opacity: pullDistance / THRESHOLD }}
          >
            <span className={`inline-block w-6 h-6 rounded-full border-2 ${pullDistance >= THRESHOLD ? 'border-accent-green' : 'border-brand-muted'} border-t-transparent animate-spin`} />
          </div>
        )}
        {loading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-28 rounded-2xl animate-shimmer" />
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center px-8">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-accent-green to-emerald-300 flex items-center justify-center mb-4 shadow-lg">
              <Calendar className="w-8 h-8 text-white" />
            </div>
            <h3 className="text-base font-extrabold text-brand-primary">No events yet</h3>
            <p className="text-xs text-brand-muted mt-1.5 max-w-xs">Be the first to organize a meetup, workshop, or social gathering in Addis!</p>
          </div>
        ) : (
          <div className="p-5 space-y-5">
            {upcomingEvents.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-2 h-2 rounded-full bg-accent-green" />
                  <h3 className="text-[10px] font-extrabold text-brand-muted uppercase tracking-wider">Upcoming ({upcomingEvents.length})</h3>
                </div>
                <div className="space-y-3">
                  {upcomingEvents.map(e => (
                    <EventCard key={e.id} event={e} onDelete={handleDelete} currentUserId={currentUser?.id} onNavigate={onNavigate} />
                  ))}
                </div>
              </div>
            )}
            {pastEvents.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-2 h-2 rounded-full bg-brand-muted/40" />
                  <h3 className="text-[10px] font-extrabold text-brand-muted uppercase tracking-wider">Past ({pastEvents.length})</h3>
                </div>
                <div className="space-y-3">
                  {pastEvents.map(e => (
                    <EventCard key={e.id} event={e} onDelete={handleDelete} currentUserId={currentUser?.id} onNavigate={onNavigate} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* FAB */}
      <button
        onClick={() => setShowCreate(true)}
        className="absolute bottom-6 right-5 w-12 h-12 bg-gradient-to-br from-accent-green to-emerald-400 text-white rounded-2xl shadow-xl flex items-center justify-center active:scale-90 transition-transform z-20 hover:shadow-2xl"
      >
        <Plus className="w-6 h-6" />
      </button>
    </div>
  );
};

export default Events;
