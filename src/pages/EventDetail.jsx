import React from 'react';
import { ArrowLeft, Calendar, MapPin, Clock, Trash2 } from 'lucide-react';
import { db, getCachedEvents } from '../db/db';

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

const formatFullDate = (dateStr) => {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
};

const formatTime = (dateStr) => {
  const d = new Date(dateStr);
  const hours = d.getHours();
  const minutes = d.getMinutes();
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours % 12 || 12;
  return `${h12}:${String(minutes).padStart(2, '0')} ${ampm}`;
};

export const EventDetail = ({ eventId, onNavigate, onShowToast }) => {
  const [event, setEvent] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [currentUser, setCurrentUser] = React.useState(null);

  React.useEffect(() => {
    const load = async () => {
      setLoading(true);
      const cached = getCachedEvents();
      const found = cached.find(e => e.id === eventId);
      if (found) {
        setEvent(found);
      }
      const user = await db.getCurrentUser();
      setCurrentUser(user);
      const events = await db.getEvents();
      const match = events.find(e => e.id === eventId);
      if (match) setEvent(match);
      setLoading(false);
    };
    load();
  }, [eventId]);

  const handleDelete = async () => {
    if (!confirm('Delete this event?')) return;
    const res = await db.deleteEvent(eventId);
    if (res.success) {
      onShowToast('Event deleted');
      onNavigate('events');
    } else {
      onShowToast(res.message, true);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col h-full bg-white">
        <div className="px-5 pt-4 pb-3 border-b border-brand-surface">
          <button onClick={() => onNavigate('events')} className="p-2 -ml-2 rounded-full hover:bg-brand-surface text-brand-secondary transition-custom">
            <ArrowLeft className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-grow flex items-center justify-center">
          <div className="w-9 h-9 border-4 border-brand-surface border-t-accent-green rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="flex flex-col h-full bg-white">
        <div className="px-5 pt-4 pb-3 border-b border-brand-surface flex items-center gap-3">
          <button onClick={() => onNavigate('events')} className="p-2 -ml-2 rounded-full hover:bg-brand-surface text-brand-secondary transition-custom">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-sm font-bold text-brand-primary">Event not found</h1>
        </div>
      </div>
    );
  }

  const cat = EVENT_CATEGORIES.find(c => c.value === event.category);
  const isOwner = currentUser?.id === event.userId;

  return (
    <div className="flex flex-col h-full bg-white relative">
      <div className="px-5 pt-4 pb-3 flex items-center justify-between border-b border-brand-surface sticky top-0 bg-white z-10 safe-top">
        <div className="flex items-center gap-3">
          <button onClick={() => onNavigate('events')} className="p-2 -ml-2 rounded-full hover:bg-brand-surface text-brand-secondary transition-custom active:scale-90">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-sm font-bold text-brand-primary">Event Details</h1>
        </div>
        {isOwner && (
          <button onClick={handleDelete} className="p-2 bg-accent-red/10 text-accent-red rounded-full hover:bg-accent-red/20 transition-custom active:scale-90">
            <Trash2 className="w-5 h-5" />
          </button>
        )}
      </div>

      <div className="flex-grow overflow-y-auto no-scrollbar">
        <div className="px-5 pt-6 pb-4 space-y-6">
          {/* Category badge + title */}
          <div className="space-y-3">
            {cat && (
              <span className="inline-flex text-xs px-3 py-1 rounded-full bg-brand-surface text-brand-muted font-bold">
                {cat.emoji} {cat.label}
              </span>
            )}
            <h1 className="text-xl font-extrabold text-brand-primary leading-tight">{event.title}</h1>
          </div>

          {/* Author row */}
          <div className="flex items-center gap-3 bg-brand-surface/40 px-4 py-3 rounded-2xl">
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-extrabold shrink-0"
              style={{ backgroundColor: event.authorAvatarColor || '#22C55E' }}
            >
              {event.authorName.substring(0, 2).toUpperCase()}
            </div>
            <div>
              <p className="text-xs font-bold text-brand-primary">{event.authorName}</p>
              <p className="text-[10px] text-brand-muted/60">Posted {new Date(event.createdAt).toLocaleDateString()}</p>
            </div>
          </div>

          {/* Description */}
          <div className="bg-brand-surface/20 rounded-2xl px-4 py-4">
            <h3 className="text-[10px] font-extrabold text-brand-muted uppercase tracking-wider mb-2">About</h3>
            <p className="text-sm text-brand-secondary leading-relaxed whitespace-pre-wrap">{event.description}</p>
          </div>

          {/* Date, Time, Location */}
          <div className="space-y-2">
            <h3 className="text-[10px] font-extrabold text-brand-muted uppercase tracking-wider mb-2">When & Where</h3>
            <div className="flex items-center gap-3 bg-brand-surface/30 px-4 py-3 rounded-2xl">
              <Calendar className="w-5 h-5 text-brand-muted shrink-0" />
              <div>
                <p className="text-xs font-bold text-brand-primary">{formatFullDate(event.eventDate)}</p>
                <p className="text-[10px] text-brand-muted">{formatTime(event.eventDate)}</p>
              </div>
            </div>
            {event.location && (
              <div className="flex items-center gap-3 bg-brand-surface/30 px-4 py-3 rounded-2xl">
                <MapPin className="w-5 h-5 text-brand-muted shrink-0" />
                <p className="text-xs font-bold text-brand-primary">{event.location}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default EventDetail;
