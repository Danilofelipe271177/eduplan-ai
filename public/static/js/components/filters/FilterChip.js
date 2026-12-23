"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = void 0;
const {
  useMemo,
  useCallback,
  useRef,
  useEffect,
  useState
} = React;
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
  'aria-describedby': ariaDescribedBy
}) {
  const colors = useMemo(() => ({
    border: color.border || '',
    bg: color.bg || '',
    text: color.text || '',
    icon: color.icon || 'radio_button_unchecked'
  }), [color.border, color.bg, color.text, color.icon]);
  const chipId = useMemo(() => id || `filter-chip-${label.replace(/\s+/g, '-').toLowerCase()}`, [id, label]);
  const countId = useMemo(() => `${chipId}-count`, [chipId]);
  const handleClick = useCallback(e => {
    if (disabled) return;
    onClick?.(e);
  }, [disabled, onClick]);
  const handleKeyDown = useCallback(e => {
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
    px-2.5 py-1
    rounded-full
    text-xs font-semibold
    transition-all duration-200
    border
    cursor-pointer
    select-none
    focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2
    ${disabled ? 'opacity-50 cursor-not-allowed pointer-events-none' : ''}
  `;
  const stateClasses = selected ? 'bg-primary text-primary-foreground border-primary shadow-xs' : disabled ? 'bg-muted text-muted-foreground border-border' : isCheckbox && colors.bg ? `${colors.bg} ${colors.text} ${colors.border} hover:shadow-sm` : 'bg-transparent text-foreground border border-border hover:bg-muted hover:shadow-sm';
  const chipHeight = 'h-9 min-h-[36px]';
  return /*#__PURE__*/React.createElement("button", {
    id: chipId,
    role: role,
    "aria-checked": checked,
    "aria-disabled": disabled,
    "aria-label": ariaLabelValue,
    "aria-describedby": ariaDescribedBy ? ariaDescribedBy : count > 0 ? countId : undefined,
    onClick: handleClick,
    onKeyDown: handleKeyDown,
    className: `${baseClasses} ${stateClasses} ${chipHeight}`,
    type: "button"
  }, icon && /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: `material-symbols-outlined text-[14px] ${selected ? 'text-primary-foreground' : disabled ? 'text-muted-foreground' : isCheckbox && colors.bg ? colors.text : 'text-muted-foreground'}`
  }, icon), /*#__PURE__*/React.createElement("span", {
    className: "whitespace-normal break-words text-left leading-tight"
  }, label), count > 0 && /*#__PURE__*/React.createElement("span", {
    id: countId,
    className: `shrink-0 text-[10px] font-semibold tabular-nums ${selected ? 'text-primary-foreground/80' : 'text-muted-foreground/80'}`,
    "aria-live": "polite",
    "aria-atomic": "true"
  }, count));
}
if (typeof window !== 'undefined') {
  window.FilterChip = FilterChip;
}
var _default = exports.default = FilterChip;
