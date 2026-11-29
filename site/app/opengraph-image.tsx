import { ImageResponse } from 'next/og';

export const alt = 'content buddy · ramble in. post out.';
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
          justifyContent: 'space-between',
          padding: 72,
          background: '#FFE14D',
          color: '#0A0A0A',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', fontSize: 36, fontWeight: 600 }}>content buddy</div>
        <div style={{ display: 'flex', flexDirection: 'column', fontSize: 150, fontWeight: 700, lineHeight: 0.9, letterSpacing: -6 }}>
          <span>ramble in.</span>
          <span style={{ fontStyle: 'italic', fontWeight: 400 }}>post out.</span>
        </div>
        <div style={{ display: 'flex', fontSize: 30, opacity: 0.7 }}>
          voice notes and raw clips into posts and reels, right inside whatsapp.
        </div>
      </div>
    ),
    size,
  );
}
