import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';

function extractText(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractText).join('');
  if (React.isValidElement(node)) return extractText(node.props?.children);
  return '';
}

function normalizeChildren(children) {
  const out = [];
  React.Children.forEach(children, (child) => {
    if (!child) return;
    if (React.isValidElement(child) && child.type === React.Fragment) {
      out.push(...normalizeChildren(child.props.children));
    } else if (React.isValidElement(child) && child.type === 'option') {
      const label = extractText(child.props.children);
      const val = child.props.value !== undefined ? String(child.props.value) : label;
      out.push({
        value: val,
        label: label || val,
        disabled: Boolean(child.props.disabled),
      });
    }
  });
  return out;
}

export default function SearchableSelect({
  options,
  children,
  value,
  onChange,
  onBlur,
  className = '',
  id,
  name,
  disabled = false,
  required = false,
  placeholder = 'Select...',
  searchPlaceholder = 'Search...',
  searchableThreshold = 5,
  ...rest
}) {
  const normalizedOptions = useMemo(() => {
    if (Array.isArray(options)) {
      return options.map((o) => ({
        value: o?.value !== undefined && o?.value !== null ? String(o.value) : '',
        label: o?.label !== undefined && o?.label !== null ? String(o.label) : String(o?.value ?? ''),
        disabled: Boolean(o?.disabled),
      }));
    }
    return normalizeChildren(children);
  }, [options, children]);

  const isSearchable = normalizedOptions.length > searchableThreshold;
  const currentVal = value !== undefined && value !== null ? String(value) : '';

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [portalStyle, setPortalStyle] = useState(null);

  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const searchInputRef = useRef(null);

  const selectedOption = useMemo(
    () => normalizedOptions.find((o) => o.value === currentVal) || null,
    [normalizedOptions, currentVal],
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return normalizedOptions;
    return normalizedOptions.filter(
      (o) => o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q),
    );
  }, [normalizedOptions, query]);

  useEffect(() => {
    if (!open) return undefined;

    const updatePosition = () => {
      const rect = triggerRef.current?.getBoundingClientRect?.();
      if (!rect || rect.width <= 0 || typeof window === 'undefined') {
        setPortalStyle(null);
        return;
      }
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUpward = spaceBelow < 280 && rect.top > 280;
      const maxWidth = Math.min(440, window.innerWidth - 16);
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - Math.max(rect.width, 220) - 8));
      setPortalStyle({
        position: 'fixed',
        left,
        top: openUpward ? Math.max(8, rect.top - 4) : rect.bottom + 4,
        transform: openUpward ? 'translateY(-100%)' : undefined,
        minWidth: Math.min(rect.width, maxWidth),
        maxWidth,
        zIndex: 250,
      });
    };

    updatePosition();
    const focusTimer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 0);

    const handleDocMouseDown = (e) => {
      if (rootRef.current?.contains(e.target) || menuRef.current?.contains(e.target)) return;
      setOpen(false);
      setQuery('');
      onBlur?.();
    };

    const handleDocKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        setQuery('');
        triggerRef.current?.focus();
      }
    };

    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    document.addEventListener('pointerdown', handleDocMouseDown);
    document.addEventListener('mousedown', handleDocMouseDown);
    document.addEventListener('keydown', handleDocKeyDown, true);

    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('pointerdown', handleDocMouseDown);
      document.removeEventListener('mousedown', handleDocMouseDown);
      document.removeEventListener('keydown', handleDocKeyDown, true);
    };
  }, [open, onBlur]);

  useEffect(() => {
    if (!open) return;
    const idx = filteredOptions.findIndex((o) => o.value === currentVal && !o.disabled);
    if (idx >= 0) {
      setActiveIndex(idx);
    } else {
      const firstEnabled = filteredOptions.findIndex((o) => !o.disabled);
      setActiveIndex(firstEnabled >= 0 ? firstEnabled : 0);
    }
  }, [open, query, filteredOptions, currentVal]);

  const controlClassName = useMemo(() => {
    const tokens = className.trim().split(/\s+/).filter(Boolean);
    const hasBorderWidth = tokens.some((t) =>
      /^!?border(?:-(?:0|2|4|8|\[.*?(?:px|rem|em|pt)\]))?$/.test(t),
    );
    const hasHorizontalPad = tokens.some((t) => /^!?p(?:x)?-/.test(t));
    const hasWidth = tokens.some((t) => /^!?(?:w-|min-w-|max-w-)/.test(t));
    return [
      !hasWidth ? 'w-full' : '',
      !hasHorizontalPad ? 'px-3' : '',
      !hasBorderWidth ? 'border' : '',
      className,
    ]
      .filter(Boolean)
      .join(' ');
  }, [className]);

  if (!isSearchable) {
    return (
      <select
        id={id}
        name={name}
        className={controlClassName}
        value={value ?? ''}
        onChange={onChange}
        onBlur={onBlur}
        disabled={disabled}
        required={required}
        {...rest}
      >
        {Array.isArray(options)
          ? normalizedOptions.map((o) => (
              <option key={o.value} value={o.value} disabled={o.disabled}>
                {o.label}
              </option>
            ))
          : children}
      </select>
    );
  }

  const selectOption = (opt) => {
    if (!opt || opt.disabled) return;
    onChange?.({ target: { value: opt.value, name } });
    setOpen(false);
    setQuery('');
    onBlur?.();
    triggerRef.current?.focus();
  };

  const handleKeyNavigation = (e) => {
    if (!open) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!filteredOptions.length) return;
      let next = activeIndex;
      for (let i = 0; i < filteredOptions.length; i += 1) {
        next = (next + 1) % filteredOptions.length;
        if (!filteredOptions[next].disabled) {
          setActiveIndex(next);
          break;
        }
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!filteredOptions.length) return;
      let prev = activeIndex;
      for (let i = 0; i < filteredOptions.length; i += 1) {
        prev = (prev - 1 + filteredOptions.length) % filteredOptions.length;
        if (!filteredOptions[prev].disabled) {
          setActiveIndex(prev);
          break;
        }
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      const targetOpt = filteredOptions[activeIndex];
      if (targetOpt && !targetOpt.disabled) {
        selectOption(targetOpt);
      }
    }
  };

  const hasWidthOverride = /(?:^|\s)(?:!w-|w-(?!full\b)|min-w-|max-w-)/.test(className);
  const displayLabel = selectedOption ? selectedOption.label : normalizedOptions[0]?.label || placeholder;
  const isPlaceholderSelected = !currentVal && selectedOption?.value === '';

  const menuElement = (
    <div
      ref={menuRef}
      data-searchable-select-menu="true"
      style={portalStyle || undefined}
      onKeyDown={handleKeyNavigation}
      className={`${
        portalStyle
          ? ''
          : 'absolute left-0 top-full mt-1 min-w-full w-max max-w-[min(440px,90vw)] z-[250]'
      } bg-white border border-[#D4DFE5] rounded-[10px] shadow-[0_12px_30px_rgba(16,24,40,0.14)] overflow-hidden`}
    >
      <div className="p-2 border-b border-[#EDF2F5] bg-[#F8FAFC]">
        <div className="relative flex items-center">
          <Search size={14} className="absolute left-2.5 text-[#7A8B93] pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="w-full pl-8 pr-7 py-1.5 text-[12.5px] bg-white border border-[#D4DFE5] rounded-[7px] text-[#1B2124] placeholder:text-[#7A8B93] focus:outline-none focus:border-[#3385F0]"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                searchInputRef.current?.focus();
              }}
              aria-label="Clear dropdown search"
              className="absolute right-1.5 text-[#7A8B93] hover:text-[#1B2124] p-0.5 bg-transparent border-0 cursor-pointer"
            >
              <X size={13} />
            </button>
          ) : null}
        </div>
      </div>

      <div role="listbox" className="max-h-[240px] overflow-y-auto py-1">
        {filteredOptions.length === 0 ? (
          <div className="px-3 py-4 text-center text-[12.5px] text-[#687780]">
            No matching options
          </div>
        ) : (
          filteredOptions.map((opt, idx) => {
            const selected = opt.value === currentVal;
            const highlighted = idx === activeIndex;
            return (
              <button
                key={`${opt.value}-${idx}`}
                type="button"
                role="option"
                aria-selected={selected}
                disabled={opt.disabled}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => selectOption(opt)}
                className={`w-full px-3 py-2 text-left text-[13px] flex items-center justify-between gap-2 transition-colors border-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  selected
                    ? 'bg-[#EAF2FF] text-[#1A6FE0] font-semibold'
                    : highlighted
                    ? 'bg-[#F4F8FA] text-[#1B2124]'
                    : 'bg-white text-[#1B2124] hover:bg-[#F4F8FA]'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {selected ? <Check size={14} className="shrink-0 text-[#1A6FE0]" /> : null}
              </button>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <div
      ref={rootRef}
      data-searchable-select-open={open ? 'true' : undefined}
      className={`relative ${hasWidthOverride ? 'inline-block max-w-full' : 'w-full'}`}
    >
      {name ? <input type="hidden" name={name} value={currentVal} /> : null}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={rest['aria-label']}
        aria-required={rest['aria-required'] ?? (required ? 'true' : undefined)}
        aria-invalid={rest['aria-invalid']}
        aria-describedby={rest['aria-describedby']}
        onClick={() => {
          if (disabled) return;
          setOpen((prev) => {
            const next = !prev;
            if (!next) setQuery('');
            return next;
          });
        }}
        className={`${controlClassName} flex items-center justify-between gap-2 text-left cursor-pointer disabled:cursor-not-allowed`}
      >
        <span className={`truncate ${isPlaceholderSelected ? 'text-[#5C6B73]' : 'text-[#1B2124]'}`}>
          {displayLabel}
        </span>
        <ChevronDown
          size={15}
          className={`shrink-0 text-[#5C6B73] transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open
        ? portalStyle && typeof document !== 'undefined'
          ? createPortal(menuElement, document.body)
          : menuElement
        : null}
    </div>
  );
}
