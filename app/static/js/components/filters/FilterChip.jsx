const { useMemo, useCallback, useRef, useEffect, useState } = React;

function FilterChip({
  label,
  selected = false,
  disabled = false,
  count = 0,
  icon = null,
  color = {},
  onClick,
  type = 'checkbox',
  id,
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
}) {
  const colors = useMemo(() => ({
    border: color.border || '',
    bg: color.bg || '',
    text: color.text || '',
    icon: color.icon || 'radio_button_unchecked',
  }), [color.border, color.bg, color.text, color.icon]);

  const chipId = useMemo(() => id || `filter-chip-${label.replace(/\s+/g, '-').toLowerCase()}`, [id, label]);
  const countId = useMemo(() => `${chipId}-count`, [chipId]);

  const handleClick = useCallback((e) => {
    if (disabled) return;
    onClick?.(e);
  }, [disabled, onClick]);

  const handleKeyDown = useCallback((e) => {
    if (disabled) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick?.(e);
    }
  }, [disabled, onClick]);

  const isCheckbox = type === 'checkbox';
  const role = isCheckbox ? 'checkbox' : 'radio';
  const checked = selected;

  const ariaLabelValue = useMemo(() => {
    if (ariaLabel) return ariaLabel;
    const countText = count > 0 ? `, ${count} plano${count > 1 ? 's' : ''}` : '';
    return `${label}${countText}${disabled ? ' (indisponível)' : ''}`;
  }, [ariaLabel, label, count, disabled]);

  const baseClasses = `
    inline-flex items-center gap-1.5 max-w-full
    px-3 py-1.5
    rounded-full
    text-xs font-semibold
    transition-all duration-200
    border
    cursor-pointer
    select-none
    focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2
    ${disabled ? 'opacity-50 cursor-not-allowed pointer-events-none' : ''}
  `;

  const stateClasses = selected
    ? 'bg-primary text-primary-foreground border-primary shadow-xs'
    : disabled
      ? 'bg-muted text-muted-foreground border-border'
      : isCheckbox && colors.bg
        ? `${colors.bg} ${colors.text} ${colors.border} hover:shadow-sm hover:scale-[1.02]`
        : 'bg-transparent text-foreground border border-border hover:bg-muted hover:shadow-sm hover:scale-[1.02]';

  const chipHeight = 'h-11 min-h-[44px] md:min-h-[48px]';

  return (
    <button
      id={chipId}
      role={role}
      aria-checked={checked}
      aria-disabled={disabled}
      aria-label={ariaLabelValue}
      aria-describedby={ariaDescribedBy ? ariaDescribedBy : (count > 0 ? countId : undefined)}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className={`${baseClasses} ${stateClasses} ${chipHeight}`}
      type="button"
    >
      {icon && (
        <span
          aria-hidden="true"
          className={`material-symbols-outlined text-[14px] ${selected ? 'text-primary-foreground' : (disabled ? 'text-muted-foreground' : (isCheckbox && colors.bg ? colors.text : 'text-muted-foreground'))}`}
        >
          {icon}
        </span>
      )}
      <span className="whitespace-normal break-words text-left leading-tight">{label}</span>
      {count > 0 && (
        <span
          id={countId}
          className={`inline-flex shrink-0 items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-xs font-bold ${
            selected
              ? 'bg-primary-foreground/20 text-primary-foreground'
              : 'bg-background/70 text-muted-foreground'
          }`}
          aria-live="polite"
          aria-atomic="true"
        >
          {count}
        </span>
      )}
    </button>
  );
}

if (typeof window !== 'undefined') {
  window.FilterChip = FilterChip;
}

export default FilterChip;