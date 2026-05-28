import React, { useState, useEffect } from 'react';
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

const EventCard = ({ event, onDelete, currentUserId }) => {
  return (
    <div className="p-4 bg-white border border-brand-surface rounded-3xl shadow-sm space-y-3">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2">
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-extrabold"
            style={{ backgroundColor: event.authorAvatarColor || '#22C55E' }}
          >
            {event.authorName.substring(0, 2).toUpperCase()}
          </div>
          <div>
            <p className="text-[10px] font-bold text-brand-muted">{event.authorName}</p>
            <p className="text-[9px] text-brand-muted/60">{new Date(event.createdAt).toLocaleDateString()}</p>
          </div>
        </div>
        <span className="text-xs px-2 py-0.5 rounded-full bg-brand-surface text-brand-muted font-bold">
          {EVENT_CATEGORIES.find(c => c.value === event.category)?.emoji} {event.category}
        </span>
      </div>

      <div>
        <h3 className="font-extrabold text-sm text-brand-primary leading-snug">{event.title}</h3>
        <p className="text-[11px] text-brand-secondary mt-1 leading-relaxed line-clamp-2">{event.description}</p>
      </div>

      <div className="flex flex-wrap gap-2 text-[10px] text-brand-muted font-semibold">
        <span className="flex items-center gap-1 bg-brand-surface px-2 py-1 rounded-lg">
          <Clock className="w-3 h-3" />
          {formatEventDate(event.eventDate)}
        </span>
        {event.location && (
          <span className="flex items-center gap-1 bg-brand-surface px-2 py-1 rounded-lg">
            <MapPin className="w-3 h-3" />
            {event.location}
          </span>
        )}
      </div>

      {event.userId === currentUserId && (
        <div className="flex items-center gap-2 pt-1">
          <button
            onClick={() => onDelete(event.id)}
            className="py-2 px-3 bg-accent-red/10 text-accent-red rounded-xl text-[10px] font-bold hover:bg-accent-red/20 transition-custom"
          >
            Delete
          </button>
        </div>
      )}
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
      <div className="px-5 pt-4 pb-3 flex items-center justify-between border-b border-brand-surface sticky top-0 bg-white z-10 safe-top">
        <div className="flex items-center gap-3">
          <button onClick={() => onNavigate('feed')} className="p-2 -ml-2 rounded-full hover:bg-brand-surface text-brand-secondary transition-custom active:scale-90">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-sm font-bold text-brand-primary">Events & Meetups</h1>
        </div>
        <button onClick={() => setShowCreate(true)} className="p-2 bg-brand-primary text-white rounded-full hover:bg-brand-secondary transition-custom active:scale-90 shadow-md">
          <Plus className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-grow overflow-y-auto px-5 py-4 space-y-4 pb-24 no-scrollbar bg-brand-surface/10">
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-40 rounded-3xl animate-shimmer" />
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Calendar className="w-12 h-12 text-brand-muted/30 mb-3" />
            <h3 className="text-sm font-extrabold text-brand-primary">No events yet</h3>
            <p className="text-[11px] text-brand-muted mt-1 max-w-xs">Be the first to organize a meetup, workshop, or social gathering!</p>
            <button onClick={() => setShowCreate(true)} className="mt-5 py-2.5 px-5 bg-brand-primary text-white text-xs font-bold rounded-2xl hover:bg-brand-secondary transition-custom flex items-center gap-1.5">
              <Plus className="w-4 h-4" /> Create Event
            </button>
          </div>
        ) : (
          <>
            {upcomingEvents.length > 0 && (
              <div>
                <h3 className="text-[10px] font-extrabold text-brand-muted uppercase tracking-wider px-1 mb-3">Upcoming ({upcomingEvents.length})</h3>
                <div className="space-y-3">
                  {upcomingEvents.map(e => (
                    <EventCard key={e.id} event={e} onDelete={handleDelete} currentUserId={currentUser?.id} />
                  ))}
                </div>
              </div>
            )}
            {pastEvents.length > 0 && (
              <div>
                <h3 className="text-[10px] font-extrabold text-brand-muted uppercase tracking-wider px-1 mb-3 mt-6">Past ({pastEvents.length})</h3>
                <div className="space-y-3 opacity-60">
                  {pastEvents.map(e => (
                    <EventCard key={e.id} event={e} onDelete={handleDelete} currentUserId={currentUser?.id} />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default Events;
