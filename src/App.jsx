import React, { useState, useEffect, Suspense, lazy, memo, useCallback } from 'react';
import { Home, MessageCircle, User, Calendar, Wifi, Battery, X } from 'lucide-react';
import { db } from './db/db';
import Onboarding from './components/Splash';
import RateLimitModal from './components/RateLimitModal';
import ReportModal from './components/ReportModal';

// LAZY LOAD PAGE COMPONENTS
const HomeFeed      = lazy(() => import('./pages/Home'));
const AskQuestion   = lazy(() => import('./pages/Ask'));
const QuestionDetail = lazy(() => import('./pages/QuestionDetail'));
const Profile       = lazy(() => import('./pages/Profile'));
const ModerationPanel = lazy(() => import('./pages/Moderation'));
const EmergencyPage = lazy(() => import('./pages/Emergency'));
const ChatPage      = lazy(() => import('./pages/Chat'));
const EventsPage    = lazy(() => import('./pages/Events'));
const EventDetailPage = lazy(() => import('./pages/EventDetail'));
const TgCallbackPage = lazy(() => import('./pages/TgCallback'));

// Restore dark mode preference on mount
(function initTheme() {
  try {
    if (localStorage.getItem('aa_dark_mode') !== '0') {
      document.documentElement.setAttribute('data-theme', 'dark');
    }
  } catch (_) {}
})();

// Register service worker for push notifications
if ('serviceWorker' in navigator && 'Notification' in window) {
  window.addEventListener('load', () => {
    const idle = window.requestIdleCallback || ((cb) => setTimeout(cb, 5000));
    idle(async () => {
      try {
        const reg = await navigator.serviceWorker.register('/sw.js');
        if (reg.active && Notification.permission === 'default') {
          Notification.requestPermission();
        }
      } catch (_) {}
    });
  });
}

const StatusBar = memo(() => {
  const [currentTime, setCurrentTime] = useState('');

  useEffect(() => {
    const updateTime = () => {
      const date = new Date();
      let hours = date.getHours();
      const minutes = date.getMinutes();
      const ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12;
      hours = hours ? hours : 12;
      const minutesStr = minutes < 10 ? '0' + minutes : minutes;
      setCurrentTime(`${hours}:${minutesStr} ${ampm}`);
    };
    
    updateTime();
    const interval = setInterval(updateTime, 15000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="hidden lg:flex h-10 px-6 items-center justify-between text-xs font-bold text-brand-primary bg-white select-none z-10 sticky top-0 border-b border-brand-surface/20 shrink-0">
      <span className="text-[11px] font-extrabold tracking-tight pt-1">
        {currentTime || '10:55 AM'}
      </span>
      
      <div className="flex items-center gap-1.5 pt-0.5">
        <span className="text-[9px] bg-brand-surface text-brand-muted px-1.5 py-0.5 rounded font-extrabold flex items-center gap-0.5 shadow-sm">
          🦁 Ask Addis
        </span>
      </div>

      <div className="flex items-center gap-1.5 text-brand-secondary">
        <Wifi className="w-3.5 h-3.5 text-brand-primary" />
        <div className="flex items-center gap-0.5">
          <Battery className="w-4 h-4 text-brand-primary fill-brand-primary" />
          <span className="text-[9px] font-extrabold">100%</span>
        </div>
      </div>
    </div>
  );
});

StatusBar.displayName = 'StatusBar';

function App() {
  const hasOnboarded = localStorage.getItem('aa_onboarded') === '1';
  const [currentScreen, setCurrentScreen] = useState(hasOnboarded ? 'feed' : 'splash');
  const [screenParams, setScreenParams] = useState({});
  const [history, setHistory] = useState(['feed']);
  
  const [rateLimit, setRateLimit] = useState({ isOpen: false, type: 'question' });
  const [report, setReport] = useState({ isOpen: false, targetId: null, targetType: null });
  
  const [toast, setToast] = useState({ message: '', isError: false, visible: false });

  useEffect(() => {
    // Only auto-init for returning users (new users go through onboarding)
    if (hasOnboarded) {
      db.initCurrentUser().catch(console.error);
    }
  }, [hasOnboarded]);

  // Smart feed cache: after mount, check if cache is stale and refresh in background
  useEffect(() => {
    const idle = window.requestIdleCallback || ((cb) => setTimeout(cb, 1000));
    idle(async () => {
      try {
        await db.getQuestions();
      } catch (_) {}
    });
  }, []);

  const showToast = useCallback((message, isError = false) => {
    setToast({ message, isError, visible: true });
    
    const timeout = setTimeout(() => {
      setToast(prev => ({ ...prev, visible: false }));
    }, 3000);
    
    return () => clearTimeout(timeout);
  }, []);

  const navigate = useCallback((screen, params = {}) => {
    setScreenParams(params);
    setCurrentScreen(screen);
    if (screen !== 'splash' && screen !== 'onboarding') {
      db.trackEvent('view_screen', { screen });
      setHistory(prev => {
          if (prev[prev.length - 1] === screen) return prev;
          return [...prev, screen];
        });
      }
  }, []);

  const handleBack = useCallback(() => {
    if (history.length <= 1) {
      navigate('feed');
      return;
    }
    const newHistory = [...history];
    newHistory.pop();
    const prevScreen = newHistory[newHistory.length - 1] || 'feed';
    setHistory(newHistory);
    setCurrentScreen(prevScreen);
  }, [history, navigate]);

  // If URL path is /tg-callback, render standalone callback page outside app shell
  if (typeof window !== 'undefined' && window.location.pathname === '/tg-callback') {
    return (
      <Suspense fallback={<div className="flex items-center justify-center h-screen"><div className="w-9 h-9 border-4 border-brand-surface border-t-accent-green rounded-full animate-spin" /></div>}>
        <TgCallbackPage />
      </Suspense>
    );
  }

  const renderScreenContent = () => {
    switch (currentScreen) {
      case 'splash':
        return <Onboarding onFinished={() => navigate('feed')} />;
        
      case 'feed':
        return (
          <HomeFeed 
            onNavigate={navigate} 
            onShowToast={showToast} 
          />
        );
        
      case 'ask-question':
        return (
          <AskQuestion 
            initialCategory={screenParams.category || ''}
            onNavigate={navigate}
            onShowToast={showToast}
            onRateLimitExceeded={(type) => setRateLimit({ isOpen: true, type })}
          />
        );
        
      case 'question-detail':
        return (
          <QuestionDetail 
            questionId={screenParams.id}
            onNavigate={navigate}
            onShowToast={showToast}
            onRateLimitExceeded={(type) => setRateLimit({ isOpen: true, type })}
            onTriggerReport={(targetId, targetType) => setReport({ isOpen: true, targetId, targetType })}
          />
        );
        
      case 'profile':
        return (
          <Profile 
            onNavigate={navigate}
            onShowToast={showToast}
          />
        );
        
      case 'moderation':
        return (
          <ModerationPanel 
            onNavigate={navigate}
            onShowToast={showToast}
          />
        );

      case 'emergency':
        return <EmergencyPage onNavigate={navigate} />;

      case 'chat':
        return (
          <ChatPage
            onNavigate={navigate}
            onShowToast={showToast}
          />
        );

      case 'events':
        return (
          <EventsPage
            onNavigate={navigate}
            onShowToast={showToast}
          />
        );

      case 'event-detail':
        return (
          <EventDetailPage
            eventId={screenParams.id}
            onNavigate={navigate}
            onShowToast={showToast}
          />
        );
        
      default:
        return <HomeFeed onNavigate={navigate} onShowToast={showToast} />;
    }
  };

  return (
    <div className="h-screen lg:h-auto lg:min-h-screen bg-brand-surface/40 flex items-center justify-center p-0 lg:p-6 font-sans">
      
      <div className="w-full h-full lg:w-[412px] lg:h-[840px] lg:max-w-md bg-white lg:rounded-[40px] lg:shadow-2xl lg:border-[10px] lg:border-brand-primary flex flex-col relative overflow-hidden lg:aspect-[9/19] select-none">
        
        <div className="hidden lg:block absolute top-0 left-1/2 -translate-x-1/2 w-32 h-5 bg-brand-primary rounded-b-2xl z-50">
          <div className="w-2 h-2 rounded-full bg-slate-800 absolute right-6 top-1/2 -translate-y-1/2" />
          <div className="w-6 h-1 bg-slate-900 absolute left-1/2 -translate-x-1/2 top-1 rounded-full" />
        </div>

        {currentScreen !== 'splash' && (
          <StatusBar />
        )}

        <div className="flex-grow flex flex-col h-full overflow-hidden relative bg-white">
          <Suspense fallback={
            <div className="flex-grow flex flex-col items-center justify-center bg-white p-6">
              <div className="w-9 h-9 border-4 border-brand-surface border-t-accent-green rounded-full animate-spin" />
              <span className="text-xs text-brand-muted font-extrabold mt-3 animate-pulse">Loading Ask Addis...</span>
            </div>
          }>
            {renderScreenContent()}
          </Suspense>
        </div>

        {/* BOTTOM NAVBAR */}
        {currentScreen !== 'splash' && currentScreen !== 'emergency' && (
          <div className="h-16 bg-white/95 backdrop-blur-md border-t border-brand-surface flex items-center justify-around px-1 pb-safe z-30 shrink-0 shadow-lg">
            
            {/* Feed */}
            <button
              onClick={() => navigate('feed')}
              className={`flex flex-col items-center justify-center flex-1 h-full transition-all select-none active:scale-95 ${
                currentScreen === 'feed' || currentScreen === 'question-detail' || currentScreen === 'ask-question'
                  ? 'text-accent-green'
                  : 'text-brand-muted hover:text-brand-secondary'
              }`}
            >
              <Home className={`w-5 h-5 transition-transform duration-200 ${
                currentScreen === 'feed' ? 'scale-110' : ''
              }`} />
              <span className="text-[10px] font-bold mt-0.5">Feed</span>
              {(currentScreen === 'feed' || currentScreen === 'question-detail' || currentScreen === 'ask-question') && (
                <span className="w-1 h-1 rounded-full bg-accent-green mt-0.5" />
              )}
            </button>

            {/* Events */}
            <button
              onClick={() => navigate('events')}
              className={`flex flex-col items-center justify-center flex-1 h-full transition-all select-none active:scale-95 ${
                currentScreen === 'events'
                  ? 'text-accent-green'
                  : 'text-brand-muted hover:text-brand-secondary'
              }`}
            >
              <Calendar className={`w-5 h-5 transition-transform duration-200 ${
                currentScreen === 'events' ? 'scale-110' : ''
              }`} />
              <span className="text-[10px] font-bold mt-0.5">Events</span>
              {currentScreen === 'events' && (
                <span className="w-1 h-1 rounded-full bg-accent-green mt-0.5" />
              )}
            </button>

            {/* Chat */}
            <button
              onClick={() => navigate('chat')}
              className={`flex flex-col items-center justify-center flex-1 h-full transition-all select-none active:scale-95 ${
                currentScreen === 'chat'
                  ? 'text-accent-green'
                  : 'text-brand-muted hover:text-brand-secondary'
              }`}
            >
              <MessageCircle className={`w-5 h-5 transition-transform duration-200 ${
                currentScreen === 'chat' ? 'scale-110' : ''
              }`} />
              <span className="text-[10px] font-bold mt-0.5">Chat</span>
              {currentScreen === 'chat' && (
                <span className="w-1 h-1 rounded-full bg-accent-green mt-0.5" />
              )}
            </button>

            {/* Profile */}
            <button
              onClick={() => navigate('profile')}
              className={`flex flex-col items-center justify-center flex-1 h-full transition-all select-none active:scale-95 ${
                currentScreen === 'profile' || currentScreen === 'moderation'
                  ? 'text-accent-green'
                  : 'text-brand-muted hover:text-brand-secondary'
              }`}
            >
              <User className={`w-5 h-5 transition-transform duration-200 ${
                currentScreen === 'profile' ? 'scale-110' : ''
              }`} />
              <span className="text-[10px] font-bold mt-0.5">Profile</span>
              {(currentScreen === 'profile' || currentScreen === 'moderation') && (
                <span className="w-1 h-1 rounded-full bg-accent-green mt-0.5" />
              )}
            </button>
          </div>
        )}

        {/* TOAST */}
        <div 
          className={`absolute left-4 right-4 z-50 p-3.5 bg-brand-primary text-white border border-brand-primary shadow-xl rounded-2xl flex items-center justify-between gap-3 text-xs font-semibold select-none transition-all duration-300 pointer-events-auto ${
            toast.visible 
              ? 'bottom-20 opacity-100 scale-100' 
              : 'bottom-16 opacity-0 scale-95 pointer-events-none'
          }`}
        >
          <div className="flex items-center gap-2 truncate">
            <span className="text-sm">🦁</span>
            <span className="truncate">{toast.message}</span>
          </div>
          <button 
            onClick={() => setToast(prev => ({ ...prev, visible: false }))}
            className="p-1 rounded-full hover:bg-white/10 text-white/80 active:scale-90 transition-custom"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

      </div>

      <RateLimitModal 
        isOpen={rateLimit.isOpen}
        onClose={() => setRateLimit({ isOpen: false, type: 'question' })}
        type={rateLimit.type}
      />

      <ReportModal 
        isOpen={report.isOpen}
        onClose={() => setReport({ isOpen: false, targetId: null, targetType: null })}
        targetId={report.targetId}
        targetType={report.targetType}
        onReportSubmitted={(msg) => showToast(msg)}
      />

    </div>
  );
}

export default App;
