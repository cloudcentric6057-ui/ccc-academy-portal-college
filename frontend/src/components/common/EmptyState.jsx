import React from 'react';
import Icon from './Icon.jsx';

export default function EmptyState({ title, msg = '', icon = 'search' }) {
  return (
    <div className="text-center py-10 px-5 text-[#4d595e]">
      <Icon name={icon} size={32} className="text-[#9caeb8] mb-2 mx-auto" />
      <b className="block text-[#1b2124]">{title}</b>
      <div>{msg}</div>
    </div>
  );
}
