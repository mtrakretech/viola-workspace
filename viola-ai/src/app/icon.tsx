import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';
export const size = { width: 32, height: 32 };
export const contentType = 'image/png';

export default async function Icon() {
  const viola = await readFile(path.join(process.cwd(), 'public/fonts/ViolaEng-Black.ttf'));
  return new ImageResponse(
    (
      <div
        style={{
          fontSize: 20,
          background: '#7c3aed',
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'white',
          fontWeight: 900,
          fontFamily: 'Viola Eng',
          border: '1px solid #a78bfa',
        }}
      >
        V
      </div>
    ),
    { ...size, fonts: [{ name: 'Viola Eng', data: viola, weight: 900, style: 'normal' }] }
  );
}

