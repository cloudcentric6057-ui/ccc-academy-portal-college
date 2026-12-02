import React from 'react';
import { INPUT_CLS, SELECT_CLS } from '../../utils/uiClasses.js';

export default function FormField({
  name,
  label,
  type = 'text',
  required = false,
  placeholder,
  disabled = false,
  hint,
  options = [],
  min,
  accept,
  autoComplete,
  full = false,
  value,
  onChange,
  onFileChange,
  invalid = false,
  idPrefix = 'f',
}) {
  const id = `${idPrefix}-${name}`;

  const commonProps = {
    id,
    name,
    required,
    'aria-required': required ? 'true' : undefined,
    'aria-invalid': invalid ? 'true' : undefined,
    'aria-describedby': hint ? `${id}-h` : undefined,
    placeholder,
    disabled,
  };

  let control;
  if (type === 'select') {
    control = (
      <select className={SELECT_CLS} {...commonProps} value={value ?? ''} onChange={(e) => onChange(name, e.target.value)}>
        {options.map((o) => (
          <option key={String(o.value)} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  } else if (type === 'textarea') {
    control = (
      <textarea
        className={INPUT_CLS}
        rows={3}
        {...commonProps}
        value={value ?? ''}
        onChange={(e) => onChange(name, e.target.value)}
      />
    );
  } else if (type === 'file') {
    control = (
      <input
        className={INPUT_CLS}
        type="file"
        accept={accept}
        {...commonProps}
        onChange={(e) => onFileChange && onFileChange(name, e.target.files[0] || null)}
      />
    );
  } else {
    control = (
      <input
        className={INPUT_CLS}
        type={type}
        min={min}
        autoComplete={autoComplete}
        {...commonProps}
        value={value ?? ''}
        onChange={(e) => onChange(name, e.target.value)}
      />
    );
  }

  return (
    <div className={`flex flex-col gap-1.5 mb-4${full ? ' col-span-full' : ''}`}>
      <label htmlFor={id} className="font-bold text-[13px]">
        {label}
        {required ? (
          <>
            {' '}
            <span className="text-[#b4232a]" aria-hidden="true">
              *
            </span>
          </>
        ) : null}
      </label>
      {control}
      {hint ? (
        <div className="text-[12px] text-[#4d595e]" id={`${id}-h`}>
          {hint}
        </div>
      ) : null}
    </div>
  );
}
