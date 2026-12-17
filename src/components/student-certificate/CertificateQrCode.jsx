import React, { useMemo } from 'react';

function hashBit(str, r, c) {
  let h = 2166136261 ^ (r * 31 + c * 17);
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 2 === 0;
}

function isFinderModule(r, c, size) {
  const inTopLeft = r < 7 && c < 7;
  const inTopRight = r < 7 && c >= size - 7;
  const inBottomLeft = r >= size - 7 && c < 7;
  if (!inTopLeft && !inTopRight && !inBottomLeft) return null;

  const lr = r >= size - 7 ? r - (size - 7) : r;
  const lc = c >= size - 7 ? c - (size - 7) : c;
  if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
  if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
  return false;
}

export default function CertificateQrCode({ value = '', size = 64 }) {
  const grid = 21;
  const cells = useMemo(() => {
    const out = [];
    for (let r = 0; r < grid; r += 1) {
      for (let c = 0; c < grid; c += 1) {
        const finder = isFinderModule(r, c, grid);
        const on = finder !== null ? finder : hashBit(value || 'cloudcentric', r, c);
        if (on) out.push({ r, c });
      }
    }
    return out;
  }, [value]);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${grid} ${grid}`}
      role="img"
      aria-label="Certificate verification QR code"
      className="rounded-[6px] border border-[#E2E8F0] bg-white p-1 shrink-0"
    >
      {cells.map((cell) => (
        <rect
          key={`${cell.r}-${cell.c}`}
          x={cell.c}
          y={cell.r}
          width={1}
          height={1}
          fill="#1B2124"
        />
      ))}
    </svg>
  );
}
