import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface ThemeSelectOption {
  value: string;
  label: string;
}

interface ThemeSelectProps {
  value: string;
  options: ThemeSelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
  menuAlign?: 'left' | 'right';
  compact?: boolean;
}

export function ThemeSelect({
  value,
  options,
  onChange,
  placeholder = 'Selecione...',
  disabled = false,
  ariaLabel,
  className = '',
  menuAlign = 'left',
  compact = false,
}: ThemeSelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const selected = options.find((opt) => opt.value === value);

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={`zp-border flex w-full items-center justify-between gap-1.5 border text-left outline-none transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
          compact
            ? 'zp-card zp-text-muted rounded px-2 py-0.5 text-[10px]'
            : 'zp-elevated zp-text-primary rounded-lg px-2.5 py-1.5 text-xs'
        }`}
        style={open ? { borderColor: 'var(--zp-accent)' } : undefined}
      >
        <span className="truncate">{selected?.label ?? placeholder}</span>
        <ChevronDown
          className={`zp-text-muted shrink-0 transition-transform ${
            compact ? 'h-3 w-3' : 'h-3.5 w-3.5'
          } ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          className={`zp-card zp-border absolute top-full z-40 mt-1.5 max-h-48 min-w-full overflow-y-auto rounded-xl border shadow-xl ${
            menuAlign === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`zp-dropdown-item flex w-full items-center justify-between gap-2 border-b border-[var(--zp-border)]/40 text-left transition last:border-b-0 cursor-pointer ${
                  compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3 py-2 text-xs'
                } ${
                  isSelected
                    ? 'zp-dropdown-selected zp-accent-soft zp-accent-text font-semibold'
                    : 'zp-text-primary zp-hover'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
