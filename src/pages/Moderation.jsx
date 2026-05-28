import React, { useState, useEffect } from 'react';
import { ArrowLeft, ShieldAlert, CheckCircle, Trash2, ExternalLink, Calendar, FileText, Check } from 'lucide-react';
import { db } from '../db/db';
import { formatRelativeTime } from './Home';

export const Moderation = ({ onNavigate, onShowToast }) => {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeFilter, setActiveFilter] = useState('all'); // all, question, answer

  const loadReports = async () => {
    try {
      const list = await db.getReports();
      setReports(list);
    } catch (e) {
      console.error("Error loading moderation reports:", e);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const handleResolve = (reportId, action) => {
    // action: 'keep' or 'delete'
    setLoading(true);
    setTimeout(async () => {
      const res = await db.resolveReport(reportId, action);
      setLoading(false);
      
      if (res.success) {
        onShowToast(action === 'delete' 
          ? 'Content deleted permanently.' 
          : 'Content verified safe. All reports cleared.'
        );
        await loadReports();
      } else {
        onShowToast('Failed to resolve report.', true);
      }
    }, 500);
  };

  // Filtered reports
  const filteredReports = reports.filter(r => {
    if (activeFilter === 'question') return r.target_type === 'question';
    if (activeFilter === 'answer') return r.target_type === 'answer';
    return true;
  });

  return (
    <div className="flex flex-col h-full bg-white relative">
      {/* 1. TOP HEADER */}
      <div className="px-5 pt-4 pb-3 flex items-center justify-between border-b border-brand-surface sticky top-0 bg-white z-10 safe-top">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => onNavigate('profile')}
            className="p-2 -ml-2 rounded-full hover:bg-brand-surface text-brand-secondary transition-custom active:scale-90"
            type="button"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-sm font-bold text-brand-primary">Moderation Center</h1>
            <p className="text-[9px] text-brand-muted font-bold leading-none mt-0.5">Admin Flagged Queue</p>
          </div>
        </div>

        <span className="text-[10px] bg-accent-orange/10 text-accent-orange px-2.5 py-1 rounded-full font-extrabold flex items-center gap-1">
          <ShieldAlert className="w-3.5 h-3.5" />
          {reports.length} reports
        </span>
      </div>

      {/* 2. FILTER SWITCHES */}
      <div className="px-5 py-2.5 border-b border-brand-surface bg-brand-card flex gap-2 shrink-0">
        <button
          onClick={() => setActiveFilter('all')}
          className={`px-3 py-1.5 rounded-xl text-[10px] font-bold transition-custom ${
            activeFilter === 'all'
              ? 'bg-brand-primary text-white'
              : 'bg-brand-surface text-brand-muted hover:text-brand-secondary'
          }`}
          type="button"
        >
          All Reports ({reports.length})
        </button>
        
        <button
          onClick={() => setActiveFilter('question')}
          className={`px-3 py-1.5 rounded-xl text-[10px] font-bold transition-custom ${
            activeFilter === 'question'
              ? 'bg-brand-primary text-white'
              : 'bg-brand-surface text-brand-muted hover:text-brand-secondary'
          }`}
          type="button"
        >
          Questions ({reports.filter(r => r.target_type === 'question').length})
        </button>

        <button
          onClick={() => setActiveFilter('answer')}
          className={`px-3 py-1.5 rounded-xl text-[10px] font-bold transition-custom ${
            activeFilter === 'answer'
              ? 'bg-brand-primary text-white'
              : 'bg-brand-surface text-brand-muted hover:text-brand-secondary'
          }`}
          type="button"
        >
          Answers ({reports.filter(r => r.target_type === 'answer').length})
        </button>
      </div>

      {/* 3. REPORTS LIST SCROLL */}
      <div className="flex-grow overflow-y-auto px-5 py-4 space-y-4 pb-24 no-scrollbar bg-brand-surface/20">
        
        {filteredReports.length > 0 ? (
          filteredReports.map((rep) => {
            return (
              <div 
                key={rep.id}
                className="p-4 bg-white border border-brand-surface rounded-2xl flex flex-col gap-3 shadow-sm relative overflow-hidden"
              >
                {/* Ribbon decoration indicating report count auto-hide threshold */}
                <div className="absolute top-0 left-0 w-1 h-full bg-accent-red" />
                
                {/* Header Metadata */}
                <div className="flex items-center justify-between text-[10px] font-semibold text-brand-muted pl-1.5">
                  <span className={`px-2 py-0.5 rounded font-extrabold uppercase ${
                    rep.target_type === 'question' 
                      ? 'bg-accent-green/10 text-accent-green' 
                      : 'bg-accent-orange/10 text-accent-orange'
                  }`}>
                    {rep.target_type}
                  </span>
                  
                  <span className="flex items-center gap-1 font-medium">
                    <Calendar className="w-3 h-3" />
                    {formatRelativeTime(rep.created_at)}
                  </span>
                </div>

                {/* Content snippet reported */}
                <div className="p-3 bg-brand-surface/50 rounded-xl border border-brand-surface/75 text-xs text-brand-secondary">
                  <div className="flex items-center gap-1 text-[10px] text-brand-muted font-bold mb-1">
                    <FileText className="w-3.5 h-3.5" />
                    <span>REPORTED CONTENTSnippet:</span>
                  </div>
                  <p className="font-semibold text-brand-primary leading-relaxed break-words">
                    {rep.contentSnippet}
                  </p>
                  
                  <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-brand-surface/60 text-[10px] text-brand-muted font-bold">
                    <span>Author: {rep.authorName}</span>
                    {rep.parentQuestionId && (
                      <button
                        onClick={() => onNavigate('question-detail', { id: rep.parentQuestionId })}
                        className="text-accent-green hover:underline flex items-center gap-0.5 font-extrabold"
                        type="button"
                      >
                        <span>View thread</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Report Reason */}
                <div className="pl-1.5 text-xs">
                  <div className="text-[10px] text-brand-muted font-bold uppercase">Reason Flagged:</div>
                  <p className="font-extrabold text-accent-red mt-0.5 leading-snug">
                    🚨 {rep.reason}
                  </p>
                  <p className="text-[10px] text-brand-muted mt-1">
                    Flagged anonymously by: <span className="font-bold text-brand-secondary">{rep.reporterUsername}</span>
                  </p>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-2 pt-2 border-t border-brand-surface/70">
                  {/* Keep Safe / Clear Flags */}
                  <button
                    onClick={() => handleResolve(rep.id, 'keep')}
                    disabled={loading}
                    className="flex-1 py-2 px-3 bg-accent-green text-white text-[10px] font-bold rounded-xl transition-custom hover:bg-green-600 active:scale-95 disabled:opacity-50 flex items-center justify-center gap-1"
                    type="button"
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    Keep Content (Safe)
                  </button>

                  {/* Delete Content */}
                  <button
                    onClick={() => handleResolve(rep.id, 'delete')}
                    disabled={loading}
                    className="py-2 px-3 bg-accent-red/10 text-accent-red hover:bg-accent-red hover:text-white text-[10px] font-bold rounded-xl transition-custom active:scale-95 disabled:opacity-50 flex items-center justify-center gap-1"
                    type="button"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete Content
                  </button>
                </div>
              </div>
            );
          })
        ) : (
          /* Empty State */
          <div className="p-8 text-center bg-white border border-brand-surface rounded-2xl py-12">
            <Check className="w-8 h-8 text-accent-green mx-auto mb-2 bg-accent-green/10 p-1.5 rounded-full" />
            <h5 className="text-xs font-extrabold text-brand-primary">All caught up!</h5>
            <p className="text-[9px] text-brand-muted mt-0.5">The moderation queue is currently empty.</p>
          </div>
        )}

      </div>
    </div>
  );
};

export default Moderation;
