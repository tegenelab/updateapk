import React, { useEffect, useState } from 'react';
import { db, supabase } from '../db/db';
import { Capacitor } from '@capacitor/core';

const CLIENT_ID = Number(import.meta.env.VITE_TELEGRAM_CLIENT_ID) || 0;
const APP_LINK = 'https://app142436382-login.tg.dev/tglogin';
const isNative = Capacitor.isNativePlatform();

const exchangeCode = async (code) => {
  const { data, error } = await supabase.functions.invoke('telegram-auth', {
    body: { code },
  });
  if (error) throw new Error(error.message);
  return data.id_token;
};

const processToken = async (idToken, onLinked, onError) => {
  try {
    const payload = JSON.parse(atob(idToken.split('.')[1]));
    const username = (payload.preferred_username || '').toLowerCase();

    // Try to recover existing account first
    const recovered = await db.recoverByTelegram(username);
    if (recovered.recovered) {
      db.trackEvent('telegram_recovery', { id: payload.sub, username });
      onLinked?.(recovered.user);
      return;
    }

    // First-time link — save telegram on current profile
    const currUser = await db.getCurrentUser();
    if (!currUser?.id) {
      // No current user, create one linked to telegram
      await db.initCurrentUser({ username });
    }
    const res = await db.updateProfile({ telegram: username });
    if (res.success) {
      db.trackEvent('telegram_login', { id: payload.sub });
      const updated = await db.getCurrentUser();
      onLinked?.(updated);
    } else {
      onError?.(res.message);
    }
  } catch (_) {
    onError?.('Failed to process login');
  }
};

export const TelegramLogin = ({ onLinked, onError }) => {
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!CLIENT_ID || isNative) return;
    const s = document.createElement('script');
    s.src = 'https://oauth.telegram.org/js/telegram-login.js';
    s.async = true;
    document.head.appendChild(s);
  }, []);

  useEffect(() => {
    if (!CLIENT_ID || !isNative) return;

    let handler;
    (async () => {
      const { App } = await import('@capacitor/app');

      const handleUrl = (url) => {
        if (!url.startsWith('askaddis://telegram-login') && !url.includes('app142436382-login.tg.dev')) return;
        setLoading(false);

        const params = new URLSearchParams(url.split('?')[1] || '');
        const code = params.get('code');
        const error = params.get('error');

        if (error) { onError?.(error); return; }
        if (!code) { onError?.('No auth code received'); return; }

        exchangeCode(code).then(idToken => processToken(idToken, onLinked, onError)).catch(err => onError?.(err.message));
      };

      const launch = await App.getLaunchUrl();
      if (launch?.url) handleUrl(launch.url);

      handler = await App.addListener('appUrlOpen', (data) => handleUrl(data.url));
    })();

    return () => { handler?.remove(); };
  }, []);

  const handleWebLogin = () => {
    setLoading(true);
    if (window.Telegram?.Login) {
      window.Telegram.Login.auth(
        { client_id: CLIENT_ID, request_access: ['write'] },
        async (data) => {
          setLoading(false);
          if (data.id_token) await processToken(data.id_token, onLinked, onError);
          else if (data.error) onError?.(data.error);
        }
      );
    } else {
      setLoading(false);
      onError?.('Telegram Login not available');
    }
  };

  const handleNativeLogin = async () => {
    setLoading(true);
    try {
      const { Browser } = await import('@capacitor/browser');
      const params = new URLSearchParams({
        client_id: String(CLIENT_ID),
        redirect_uri: `https://askaddis.vercel.app/tg-callback`,
        response_type: 'code',
        scope: 'openid profile',
        state: crypto.randomUUID(),
      });
      await Browser.open({ url: `https://oauth.telegram.org/auth?${params}`, windowName: '_blank' });
    } catch (err) {
      setLoading(false);
      onError?.(err.message);
    }
  };

  const handleClick = isNative ? handleNativeLogin : handleWebLogin;

  if (!CLIENT_ID) return null;

  return (
    <button
      onClick={handleClick}
      disabled={loading}
      className="w-full flex items-center justify-center gap-2.5 py-3.5 px-4 bg-white border border-brand-surface rounded-2xl hover:bg-brand-surface/50 active:scale-[0.98] disabled:opacity-50 transition-all font-bold text-sm text-brand-primary shadow-sm"
    >
      {loading ? (
        <span className="inline-block w-4 h-4 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
      ) : (
        <span className="text-lg">✈️</span>
      )}
      Login with Telegram
    </button>
  );
};

export default TelegramLogin;
