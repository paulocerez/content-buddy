import { ImageResponse } from 'next/og';

export const alt = 'Content Buddy · Your content bestie lives in WhatsApp';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: 80,
          background: '#FFF8EC',
          color: '#14110F',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, fontSize: 40, fontWeight: 800 }}>
          <svg width="80" height="80" viewBox="0 0 64 64">
            <path
              d="M32 4c15.5 0 28 11 28 25.5S47.5 55 32 55c-3.2 0-6.3-.4-9.1-1.3L10 59l3.4-10.6C7.6 43.8 4 37 4 29.5 4 15 16.5 4 32 4Z"
              fill="#FFE14D"
              stroke="#14110F"
              strokeWidth="3.5"
            />
            <ellipse cx="22" cy="26" rx="3.2" ry="4.2" fill="#14110F" />
            <ellipse cx="41" cy="26" rx="3.2" ry="4.2" fill="#14110F" />
            <path d="M22.5 35.5c5 6 14 6 19 0" fill="none" stroke="#14110F" strokeWidth="3.5" strokeLinecap="round" />
          </svg>
          Content Buddy
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', marginTop: 40, fontSize: 96, fontWeight: 900, lineHeight: 1, letterSpacing: -3 }}>
          Your content&nbsp;<span style={{ background: '#FFE14D', padding: '0 12px', borderRadius: 16 }}>bestie</span>&nbsp;lives in
          WhatsApp.
        </div>
        <div style={{ display: 'flex', marginTop: 40, fontSize: 32, color: '#4A4540' }}>
          Ideas, posts, scripts and edited videos, made with you in the chat.
        </div>
      </div>
    ),
    size,
  );
}
