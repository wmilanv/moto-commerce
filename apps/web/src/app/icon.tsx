import { ImageResponse } from 'next/og';

export const size = {
  width: 32,
  height: 32,
};
export const contentType = 'image/png';

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#080A0D',
          borderRadius: '8px',
          border: '2px solid #C8F135',
          color: '#C8F135',
          fontSize: 18,
          fontWeight: 800,
          letterSpacing: '-0.05em',
        }}
      >
        M
      </div>
    ),
    { ...size },
  );
}
