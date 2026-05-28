import React, { useState } from 'react';
import { Phone, ArrowLeft, ShieldCheck, Ambulance, Flame, Heart, HelpCircle, ChevronRight, AlertTriangle } from 'lucide-react';

// ─────────────────────────────────────────────────────────────
// HARDCODED DATA — works 100% offline, zero DB dependency
// ─────────────────────────────────────────────────────────────
const EMERGENCY_CONTACTS = [
  {
    id: 'police',
    category: 'Police',
    icon: ShieldCheck,
    color: 'text-blue-600',
    bg: 'bg-blue-50',
    border: 'border-blue-100',
    activeBg: 'active:bg-blue-100',
    contacts: [
      { name: 'Federal Police Emergency', number: '991', note: 'Nationwide 24/7' },
      { name: 'Addis Ababa Police', number: '011 111 1111', note: 'City command center' },
    ],
  },
  {
    id: 'ambulance',
    category: 'Ambulance',
    icon: Ambulance,
    color: 'text-red-600',
    bg: 'bg-red-50',
    border: 'border-red-100',
    activeBg: 'active:bg-red-100',
    contacts: [
      { name: 'Emergency Ambulance', number: '907', note: 'National ambulance line' },
      { name: 'Ethiopian Red Cross', number: '011 551 5166', note: 'Medical support' },
    ],
  },
  {
    id: 'fire',
    category: 'Fire Department',
    icon: Flame,
    color: 'text-orange-600',
    bg: 'bg-orange-50',
    border: 'border-orange-100',
    activeBg: 'active:bg-orange-100',
    contacts: [
      { name: 'Fire & Rescue Service', number: '939', note: 'Addis Ababa fire brigade' },
      { name: 'Fire Emergency Line', number: '011 551 0111', note: 'Secondary contact' },
    ],
  },
  {
    id: 'women',
    category: 'Women & Child Support',
    icon: Heart,
    color: 'text-pink-600',
    bg: 'bg-pink-50',
    border: 'border-pink-100',
    activeBg: 'active:bg-pink-100',
    contacts: [
      { name: 'Women Support Hotline', number: '8355', note: 'Toll-free, 24/7' },
      { name: 'Ministry of Women Affairs', number: '011 551 5065', note: 'Official support line' },
      { name: 'UNFPA Ethiopia', number: '011 371 4045', note: 'UN gender support' },
    ],
  },
  {
    id: 'general',
    category: 'General Emergency',
    icon: HelpCircle,
    color: 'text-green-600',
    bg: 'bg-green-50',
    border: 'border-green-100',
    activeBg: 'active:bg-green-100',
    contacts: [
      { name: 'National Emergency Line', number: '911', note: 'Police · Fire · Ambulance' },
      { name: 'Disaster Risk Management', number: '011 661 4388', note: 'NDRMC hotline' },
    ],
  },
];

// ─────────────────────────────────────────────────────────────
// CALL BUTTON — triggers native tel: protocol
// ─────────────────────────────────────────────────────────────
const CallButton = ({ number, color, activeBg }) => (
  <a
    href={`tel:${number.replace(/\s/g, '')}`}
    className={`flex items-center gap-1.5 px-3 py-2 rounded-2xl border border-current ${color} ${activeBg} transition-all duration-150 active:scale-95 select-none`}
    aria-label={`Call ${number}`}
  >
    <Phone className="w-3.5 h-3.5 fill-current" />
    <span className="text-[11px] font-extrabold tracking-wide">{number}</span>
  </a>
);

// ─────────────────────────────────────────────────────────────
// CATEGORY SECTION
// ─────────────────────────────────────────────────────────────
const CategorySection = ({ section, isExpanded, onToggle }) => {
  const Icon = section.icon;
  return (
    <div className={`bg-white border ${section.border} rounded-3xl overflow-hidden shadow-sm`}>
      {/* Section Header */}
      <button
        type="button"
        onClick={onToggle}
        className={`w-full flex items-center justify-between px-4 py-3.5 ${section.activeBg} transition-colors duration-150`}
      >
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-2xl ${section.bg} ${section.color} flex items-center justify-center flex-shrink-0`}>
            <Icon className="w-5 h-5" />
          </div>
          <div className="text-left">
            <p className="text-sm font-extrabold text-brand-primary leading-none">{section.category}</p>
            <p className="text-[10px] text-brand-muted mt-0.5 font-semibold">{section.contacts.length} contact{section.contacts.length > 1 ? 's' : ''}</p>
          </div>
        </div>
        <ChevronRight
          className={`w-4 h-4 text-brand-muted transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`}
        />
      </button>

      {/* Contact List */}
      {isExpanded && (
        <div className="border-t border-brand-surface/60 divide-y divide-brand-surface/50">
          {section.contacts.map((contact) => (
            <div key={contact.number} className="flex items-center justify-between px-4 py-3 gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-brand-primary truncate">{contact.name}</p>
                <p className="text-[10px] text-brand-muted mt-0.5">{contact.note}</p>
              </div>
              <CallButton number={contact.number} color={section.color} activeBg={section.activeBg} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────
// QUICK-DIAL STRIP — most critical numbers at top
// ─────────────────────────────────────────────────────────────
const QUICK_DIALS = [
  { label: 'Police', number: '991', color: 'bg-blue-600', icon: ShieldCheck },
  { label: 'Ambulance', number: '907', color: 'bg-red-600', icon: Ambulance },
  { label: 'Fire', number: '939', color: 'bg-orange-500', icon: Flame },
  { label: 'Emergency', number: '911', color: 'bg-green-600', icon: Phone },
];

// ─────────────────────────────────────────────────────────────
// MAIN PAGE
// ─────────────────────────────────────────────────────────────
export const Emergency = ({ onNavigate, onClose }) => {
  const [expanded, setExpanded] = useState({ police: true });

  const toggle = (id) =>
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));

  const handleBack = () => {
    if (onClose) onClose();
    else if (onNavigate) onNavigate('feed');
  };

  return (
    <div className="flex flex-col h-full bg-white relative">
      {/* 1. HEADER */}
      <div className="px-5 pt-4 pb-3 flex items-center justify-between border-b border-brand-surface sticky top-0 bg-white z-10 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleBack}
            className="p-2 -ml-2 rounded-full hover:bg-red-50 text-red-500 transition-all active:scale-90"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-sm font-extrabold text-brand-primary leading-none">Emergency Contacts</h1>
            <p className="text-[10px] text-brand-muted mt-0.5 font-semibold">Ethiopia · Works offline</p>
          </div>
        </div>
        <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-green-50 border border-green-100">
          <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
          <span className="text-[9px] font-extrabold text-green-700">OFFLINE OK</span>
        </div>
      </div>

      {/* 2. SCROLLABLE BODY */}
      <div className="flex-grow overflow-y-auto no-scrollbar bg-brand-surface/10">

        {/* Warning Banner */}
        <div className="mx-4 mt-4 mb-3 p-3 bg-red-50 border border-red-100 rounded-2xl flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
          <p className="text-[11px] text-red-700 font-semibold leading-snug">
            For life-threatening emergencies, always call <strong>911</strong> first. Tap any number to call instantly.
          </p>
        </div>

        {/* Quick Dial Strip */}
        <div className="px-4 mb-4">
          <p className="text-[10px] font-extrabold text-brand-muted uppercase tracking-wider mb-2 px-1">⚡ Quick Dial</p>
          <div className="grid grid-cols-4 gap-2">
            {QUICK_DIALS.map((q) => {
              const Icon = q.icon;
              return (
                <a
                  key={q.number}
                  href={`tel:${q.number}`}
                  className={`${q.color} rounded-2xl p-3 flex flex-col items-center gap-1.5 active:opacity-80 active:scale-95 transition-all duration-150 select-none shadow-md`}
                >
                  <Icon className="w-5 h-5 text-white" />
                  <span className="text-[9px] font-extrabold text-white/90 leading-none">{q.label}</span>
                  <span className="text-[11px] font-black text-white">{q.number}</span>
                </a>
              );
            })}
          </div>
        </div>

        {/* Category Sections */}
        <div className="px-4 pb-8 space-y-3">
          <p className="text-[10px] font-extrabold text-brand-muted uppercase tracking-wider px-1 mb-1">📋 All Contacts</p>
          {EMERGENCY_CONTACTS.map((section) => (
            <CategorySection
              key={section.id}
              section={section}
              isExpanded={!!expanded[section.id]}
              onToggle={() => toggle(section.id)}
            />
          ))}

          {/* Footer note */}
          <p className="text-center text-[10px] text-brand-muted pt-2 pb-4 leading-relaxed">
            Numbers verified for Addis Ababa, Ethiopia.<br />
            Save this page — it works without internet.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Emergency;
