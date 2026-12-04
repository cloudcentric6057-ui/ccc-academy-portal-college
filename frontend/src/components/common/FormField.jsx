import React, { useState } from 'react';
import Icon from './Icon.jsx';
import { INPUT_CLS, SELECT_CLS } from '../../utils/uiClasses.js';

export default function FormField({
  name,
  label,
  type = 'text',
  required = false,
  placeholder,
  disabled = false,
  hint,
  error = '',
  options = [],
  min,
  maxLength,
  accept,
  autoComplete,
  full = false,
  showPasswordToggle = true,
  value,
  onChange,
  onBlur,
  onFileChange,
  invalid = false,
  idPrefix = 'f',
}) {
  const [showPassword, setShowPassword] = useState(false);
  const id = `${idPrefix}-${name}`;
  const hasError = Boolean(error || invalid);
  const describedBy = [hint ? `${id}-h` : '', error ? `${id}-err` : ''].filter(Boolean).join(' ') || undefined;
  const isPasswordWithToggle = type === 'password' && showPasswordToggle;
  const effectiveType = isPasswordWithToggle ? (showPassword ? 'text' : 'password') : type;

  const commonProps = {
    id,
    name,
    required,
    'aria-required': required ? 'true' : undefined,
    'aria-invalid': hasError ? 'true' : undefined,
    'aria-describedby': describedBy,
    placeholder,
    disabled,
    onBlur: () => onBlur && onBlur(name),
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
        maxLength={maxLength}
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
  } else if (isPasswordWithToggle) {
    control = (
      <div className="relative">
        <input
          className={`${INPUT_CLS} !pr-[64px]`}
          type={effectiveType}
          min={min}
          maxLength={maxLength}
          autoComplete={autoComplete}
          {...commonProps}
          value={value ?? ''}
          onChange={(e) => onChange(name, e.target.value)}
        />
        <button
          type="button"
          aria-label={showPassword ? `Hide ${label}` : `Show ${label}`}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 bg-transparent border-0 text-[#1a6fe0] font-bold text-[12px] px-2 py-1.5 rounded-[6px] cursor-pointer hover:bg-[#e6f0fe]"
          onClick={() => setShowPassword((prev) => !prev)}
        >
          {showPassword ? 'Hide' : 'Show'}
        </button>
      </div>
    );
  } else {
    control = (
      <input
        className={INPUT_CLS}
        type={type}
        min={min}
        maxLength={maxLength}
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
      {error ? (
        <p className="text-[12px] font-semibold text-[#b4232a] flex items-start gap-1.5 m-0" id={`${id}-err`} role="alert">
          <span className="mt-[2px] shrink-0">
            <Icon name="alert" size={13} />
          </span>
          <span>{error}</span>
        </p>
      ) : null}
      {hint ? (
        <div className="text-[12px] text-[#4d595e]" id={`${id}-h`}>
          {hint}
        </div>
      ) : null}
    </div>
  );
}
