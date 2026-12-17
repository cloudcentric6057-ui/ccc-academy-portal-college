import React from 'react';
import { avatarColor, initials } from '../../utils/format.js';

const AVATAR_SIZES = {
  '': 'w-9 h-9 text-[13px]',
  lg: 'w-16 h-16 text-[22px]',
  sm: 'w-7 h-7 text-[11px]',
};

export function Avatar({ name, size = '', className = '' }) {
  return (
    <span
      className={`rounded-full inline-grid place-items-center text-white font-bold flex-none ${AVATAR_SIZES[size] || AVATAR_SIZES['']} ${className}`.trim()}
      style={{ background: avatarColor(name) }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

export function Person({ name, sub, size = '' }) {
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <Avatar name={name} size={size} />
      <div className="min-w-0">
        <b className="block font-bold leading-[1.3]">{name}</b>
        <span className="block text-[12px] text-[#4d595e] overflow-hidden text-ellipsis">{sub || ''}</span>
      </div>
    </div>
  );
}
