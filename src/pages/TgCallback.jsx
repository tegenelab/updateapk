import React, { useEffect } from 'react';

const TgCallback = () => {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const error = params.get('error');
    if (error) {
      document.body.innerHTML = `<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;font-family:sans-serif;padding:20px;text-align:center">
        <p style="color:#ef4444;font-weight:bold">Login failed: ${error}</p>
        <p style="color:#6b7280;font-size:14px">Please close this tab and try again in the app.</p>
      </div>`;
      return;
    }
    if (code) {
      window.location.href = `intent://telegram-login?code=${code}#Intent;scheme=askaddis;package=com.example.madingo;end`;
      document.body.innerHTML = `<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;font-family:sans-serif;padding:20px;text-align:center">
        <div style="width:48px;height:48px;border:4px solid #e5e7eb;border-top-color:#22C55E;border-radius:50%;animation:spin 0.8s linear infinite;margin-bottom:16px"></div>
        <p style="font-weight:bold;color:#111827">Login successful!</p>
        <p style="color:#6b7280;font-size:14px;margin-top:4px">Opening Ask Addis...</p>
        <p style="color:#9ca3af;font-size:12px;margin-top:16px">If the app doesn't open automatically, close this tab and open Ask Addis manually.</p>
        <style>@keyframes spin{to{transform:rotate(360deg)}}</style>
      </div>`;
    }
  }, []);

  return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', fontFamily: 'sans-serif' }}>
    <div style={{ width: 48, height: 48, border: '4px solid #e5e7eb', borderTopColor: '#22C55E', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
    <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
  </div>;
};

export default TgCallback;
