import React from 'react';

export function HomeContainer({ children, className = '' }) {
  return <div className={`cc-container ${className}`.trim()}>{children}</div>;
}

export default function SectionHeading({
  eyebrow,
  title,
  description,
  align = 'center',
  dark = false,
}) {
  return (
    <div className={`section-head ${align === 'left' ? 'left' : 'center'}`}>
      {eyebrow ? (
        <span
          className="cc-kicker mb-2.5"
          style={dark ? { color: '#ffb570' } : undefined}
        >
          {eyebrow}
        </span>
      ) : null}
      <h2
        className="cc-h2"
        style={{ color: dark ? '#ffffff' : 'var(--cc-text-primary)' }}
      >
        {title}
      </h2>
      {description ? (
        <p
          className="cc-subtitle"
          style={{ color: dark ? '#cbd5e1' : 'var(--cc-text-secondary)' }}
        >
          {description}
        </p>
      ) : null}
    </div>
  );
}
