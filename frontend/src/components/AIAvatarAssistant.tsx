import React, { useState, useRef } from 'react';
import Player from 'lottie-react';
import aiAvatarLottie from '../assets/ai-avatar.json'; // Place your downloaded Lottie JSON here

const AVATAR_SIZE = 64;

const AIAvatarAssistant: React.FC<{ textToRead?: string }> = ({ textToRead }) => {
  const [open, setOpen] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const [showControls, setShowControls] = useState(false);
  const synthRef = useRef<SpeechSynthesisUtterance | null>(null);

  const handlePlay = () => {
    if (speaking) return;
    const text = textToRead || document.body.innerText;
    if ('speechSynthesis' in window && text) {
      const utterance = new window.SpeechSynthesisUtterance(text);
      synthRef.current = utterance;
      setSpeaking(true);
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleStop = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
    }
  };

  if (!open) return null;

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 28,
        right: 28,
        zIndex: 99999,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        background: 'transparent',
      }}
      onMouseEnter={() => setShowControls(true)}
      onMouseLeave={() => setShowControls(false)}
      tabIndex={0}
      onFocus={() => setShowControls(true)}
      onBlur={() => setShowControls(false)}
    >
      {/* Controls bubble */}
      {showControls && (
        <div
          style={{
            marginBottom: 12,
            background: 'rgba(255,255,255,1)',
            borderRadius: 16,
            boxShadow: '0 4px 24px rgba(0,0,0,0.15)',
            padding: '12px 18px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            minWidth: 120,
            animation: 'fadeInUp 0.2s',
          }}
        >
          <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 8, color: '#6366f1', letterSpacing: 0.5 }}>AI Reader</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              onClick={handlePlay}
              disabled={speaking}
              style={{
                background: '#10b981', color: 'white', border: 'none', borderRadius: 8, padding: '6px 14px', fontWeight: 600, cursor: 'pointer',
                opacity: speaking ? 0.6 : 1,
                transition: 'opacity 0.2s',
                fontSize: 15,
              }}
            >
              ▶ Speak
            </button>
            <button
              onClick={handleStop}
              disabled={!speaking}
              style={{
                background: '#ef4444', color: 'white', border: 'none', borderRadius: 8, padding: '6px 14px', fontWeight: 600, cursor: 'pointer',
                opacity: !speaking ? 0.6 : 1,
                transition: 'opacity 0.2s',
                fontSize: 15,
              }}
            >
              ■ Stop
            </button>
          </div>
        </div>
      )}
      {/* Avatar (always visible) */}
      <div style={{ position: 'relative', width: AVATAR_SIZE, height: AVATAR_SIZE, borderRadius: '100%', boxShadow: '0 2px 8px rgba(0,0,0,0.10)', background: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Player
          autoplay
          loop
          animationData={aiAvatarLottie}
          style={{ width: AVATAR_SIZE, height: AVATAR_SIZE }}
          speed={speaking ? 1.5 : 1}
        />
        {/* Close button */}
        <button
          onClick={() => {
            handleStop();
            setOpen(false);
          }}
          style={{
            position: 'absolute',
            top: -8,
            right: -8,
            background: '#fff',
            border: '1px solid #eee',
            borderRadius: '50%',
            width: 24,
            height: 24,
            color: '#888',
            fontSize: 18,
            cursor: 'pointer',
            boxShadow: '0 2px 8px rgba(0,0,0,0.10)',
            display: showControls ? 'block' : 'none',
            zIndex: 2,
          }}
          aria-label="Close AI Avatar"
        >
          ×
        </button>
      </div>
      <style>{`
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
};

export default AIAvatarAssistant; 