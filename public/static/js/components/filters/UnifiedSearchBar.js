"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = void 0;
const {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo
} = React;
function useClickOutside(ref, handler) {
  useEffect(() => {
    const listener = event => {
      if (!ref.current || ref.current.contains(event.target)) return;
      handler(event);
    };
    document.addEventListener('mousedown', listener);
    document.addEventListener('touchstart', listener);
    return () => {
      document.removeEventListener('mousedown', listener);
      document.removeEventListener('touchstart', listener);
    };
  }, [ref, handler]);
}
function useKeyDown(handler) {
  useEffect(() => {
    const listener = event => handler(event);
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, [handler]);
}
const ITEMS_PER_PAGE = 20;
function UnifiedSearchBar({
  value,
  onChange,
  onSubmit,
  suggestions = {
    disciplines: [],
    classes: [],
    skills: []
  },
  recentSearches = [],
  disabled = false,
  onDisciplineSelect,
  onClassSelect,
  onSkillSelect,
  getSubjectColors: getSubjectColorsFn,
  // Task 2: semântica de "limpar histórico" (botão "Limpar" da seção).
  // Sem debounce: onChange propaga síncrono (o filtro é barato).
  onRemoveRecentSearch,
  filtersTrigger = null
}) {
  const hasTrigger = Boolean(filtersTrigger);
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const highlightedIndexRef = useRef(-1);
  highlightedIndexRef.current = highlightedIndex;
  const [localValue, setLocalValue] = useState(value);
  const [visibleCount, setVisibleCount] = useState(ITEMS_PER_PAGE);
  const inputRef = useRef(null);
  const dropdownRef = useRef(null);
  const dropdownListRef = useRef(null);
  useEffect(() => {
    setLocalValue(value);
  }, [value]);
  useClickOutside(dropdownRef, () => setIsOpen(false));
  const allSuggestions = useMemo(() => {
    const items = [];
    if (recentSearches.length > 0) {
      items.push({
        type: 'section',
        label: 'Histórico recente',
        key: 'recent'
      });
      recentSearches.forEach((search, i) => items.push({
        type: 'recent',
        value: search,
        index: i,
        key: `recent-${i}`
      }));
    }
    if (suggestions.disciplines?.length > 0) {
      items.push({
        type: 'section',
        label: 'Disciplinas',
        key: 'disciplines'
      });
      suggestions.disciplines.forEach((disc, i) => items.push({
        type: 'discipline',
        value: disc,
        index: i,
        key: `discipline-${i}`
      }));
    }
    if (suggestions.classes?.length > 0) {
      items.push({
        type: 'section',
        label: 'Turmas',
        key: 'classes'
      });
      suggestions.classes.forEach((cls, i) => items.push({
        type: 'class',
        value: cls,
        index: i,
        key: `class-${i}`
      }));
    }
    if (suggestions.skills?.length > 0) {
      items.push({
        type: 'section',
        label: 'Habilidades BNCC',
        key: 'skills'
      });
      suggestions.skills.forEach((skill, i) => items.push({
        type: 'skill',
        value: skill,
        index: i,
        key: `skill-${i}`
      }));
    }
    return items;
  }, [recentSearches, suggestions]);
  const selectableItems = useMemo(() => allSuggestions.filter(item => item.type !== 'section'), [allSuggestions]);
  const selectableIndexByKey = useMemo(() => {
    const map = new Map();
    selectableItems.forEach((item, idx) => map.set(item.key, idx));
    return map;
  }, [selectableItems]);
  const visibleSelectableItems = useMemo(() => {
    let count = 0;
    const visibleKeys = new Set();
    for (const item of allSuggestions) {
      if (item.type !== 'section') {
        if (count < visibleCount) {
          visibleKeys.add(item.key);
          count++;
        } else {
          break;
        }
      } else {
        visibleKeys.add(item.key);
      }
    }
    return visibleKeys;
  }, [allSuggestions, visibleCount]);
  const hasMoreItems = selectableItems.length > visibleCount;
  const handleSelect = useCallback(item => {
    const {
      type,
      value: itemValue
    } = item;
    let inputValue = itemValue;
    switch (type) {
      case 'discipline':
        onDisciplineSelect?.(itemValue);
        break;
      case 'class':
        inputValue = itemValue.name;
        onClassSelect?.(itemValue.id);
        break;
      case 'skill':
        onSkillSelect?.(itemValue);
        break;
      case 'recent':
        break;
    }
    setLocalValue(inputValue);
    onChange(inputValue);
    setIsOpen(false);
    setHighlightedIndex(-1);
    highlightedIndexRef.current = -1;
    setVisibleCount(ITEMS_PER_PAGE);
  }, [onChange, onDisciplineSelect, onClassSelect, onSkillSelect]);
  const handleKeyDown = useCallback(e => {
    if (!isOpen) {
      if (e.key === '/' && document.activeElement !== inputRef.current) {
        e.preventDefault();
        inputRef.current?.focus();
        setIsOpen(true);
      }
      return;
    }
    switch (e.key) {
      case 'ArrowDown':
        {
          e.preventDefault();
          setHighlightedIndex(prev => {
            const next = Math.min(prev + 1, selectableItems.length - 1);
            highlightedIndexRef.current = next;
            return next;
          });
          break;
        }
      case 'ArrowUp':
        {
          e.preventDefault();
          setHighlightedIndex(prev => {
            const next = Math.max(prev - 1, -1);
            highlightedIndexRef.current = next;
            return next;
          });
          break;
        }
      case 'Enter':
        {
          e.preventDefault();
          const currentIndex = highlightedIndexRef.current;
          if (currentIndex >= 0 && currentIndex < selectableItems.length) {
            const item = selectableItems[currentIndex];
            handleSelect(item);
          } else {
            onSubmit(localValue);
          }
          setIsOpen(false);
          setHighlightedIndex(-1);
          highlightedIndexRef.current = -1;
          break;
        }
      case 'Escape':
        {
          e.preventDefault();
          setIsOpen(false);
          setHighlightedIndex(-1);
          highlightedIndexRef.current = -1;
          inputRef.current?.focus();
          break;
        }
    }
  }, [isOpen, selectableItems, localValue, onSubmit, handleSelect]);
  const handleGlobalKeyDown = useCallback(e => {
    if (e.key === '/' && document.activeElement !== inputRef.current) {
      e.preventDefault();
      inputRef.current?.focus();
      setIsOpen(true);
    }
  }, []);
  useKeyDown(handleGlobalKeyDown);
  const handleInputChange = useCallback(e => {
    const newValue = e.target.value;
    setLocalValue(newValue);
    onChange(newValue);
    setIsOpen(true);
    setHighlightedIndex(-1);
  }, [onChange]);
  const handleFocus = useCallback(() => {
    if (allSuggestions.length > 0) {
      setIsOpen(true);
      setVisibleCount(ITEMS_PER_PAGE);
    }
  }, [allSuggestions.length]);
  const handleDropdownScroll = useCallback(e => {
    const {
      scrollTop,
      scrollHeight,
      clientHeight
    } = e.target;
    if (scrollTop + clientHeight >= scrollHeight - 50) {
      setVisibleCount(prev => Math.min(prev + ITEMS_PER_PAGE, selectableItems.length));
    }
  }, [selectableItems.length]);
  const handleBlur = useCallback(e => {
    // Anexado ao CONTAINER (não ao input): o foco pode migrar do input para
    // uma sugestão dentro do dropdown (Tab). Fechar nesse momento desmontava
    // o botão focado e o foco caía no <body> (E2E 5: Tab a partir da busca).
    const next = e.relatedTarget;
    if (next && e.currentTarget.contains(next)) return;
    setTimeout(() => setIsOpen(false), 150);
  }, []);
  const handleClearRecent = useCallback(() => {
    onRemoveRecentSearch?.();
  }, [onRemoveRecentSearch]);
  const getSubjectColors = disciplina => {
    if (getSubjectColorsFn) {
      return getSubjectColorsFn(disciplina);
    }
    if (typeof window !== 'undefined' && window.getSubjectColors) {
      return window.getSubjectColors(disciplina);
    }
    return {
      border: '',
      bg: '',
      text: '',
      icon: 'school'
    };
  };
  const shiftIcon = shift => {
    switch (shift) {
      case 'Matutino':
        return 'wb_sunny';
      case 'Vespertino':
        return 'wb_twilight';
      case 'Integral':
        return 'schedule';
      default:
        return 'groups';
    }
  };
  if (!isOpen || allSuggestions.length === 0) {
    return /*#__PURE__*/React.createElement("div", {
      className: "relative w-full min-w-0",
      ref: dropdownRef,
      onBlur: handleBlur
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-[18px] pointer-events-none"
    }, "search"), /*#__PURE__*/React.createElement("input", {
      ref: inputRef,
      type: "text",
      value: localValue,
      onChange: handleInputChange,
      onFocus: handleFocus,
      onKeyDown: handleKeyDown,
      placeholder: "Buscar por tema, disciplina, s\xE9rie ou habilidade...",
      disabled: disabled,
      role: "combobox",
      "aria-autocomplete": "list",
      "aria-controls": "search-suggestions",
      "aria-activedescendant": highlightedIndex >= 0 ? `suggestion-${highlightedIndex}` : undefined,
      "aria-expanded": isOpen,
      className: `w-full pl-10 ${hasTrigger ? 'pr-24' : 'pr-10'} h-12 min-h-[44px] rounded-xl bg-[var(--surface-container-low,#EBF6F4)] border border-border text-sm text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-ring focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:outline-none outline-none transition-all`
    }), localValue && /*#__PURE__*/React.createElement("button", {
      onClick: () => {
        setLocalValue('');
        onChange('');
      },
      className: `absolute ${hasTrigger ? 'right-[68px]' : 'right-3'} top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5 rounded-md hover:bg-muted transition cursor-pointer`,
      title: "Limpar busca",
      "aria-label": "Limpar busca"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "material-symbols-outlined text-[16px]"
    }, "close")), filtersTrigger && /*#__PURE__*/React.createElement("span", {
      className: "absolute right-2 top-1/2 -translate-y-1/2",
      onClick: () => setIsOpen(false)
    }, filtersTrigger));
  }
  return /*#__PURE__*/React.createElement("div", {
    className: "relative w-full min-w-0",
    ref: dropdownRef,
    onBlur: handleBlur
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-[18px] pointer-events-none"
  }, "search"), /*#__PURE__*/React.createElement("input", {
    ref: inputRef,
    type: "text",
    value: localValue,
    onChange: handleInputChange,
    onFocus: handleFocus,
    onKeyDown: handleKeyDown,
    placeholder: "Buscar por tema, disciplina, s\xE9rie ou habilidade...",
    disabled: disabled,
    role: "combobox",
    "aria-autocomplete": "list",
    "aria-controls": "search-suggestions",
    "aria-activedescendant": highlightedIndex >= 0 ? `suggestion-${highlightedIndex}` : undefined,
    "aria-expanded": isOpen,
    className: `w-full pl-10 ${hasTrigger ? 'pr-24' : 'pr-10'} h-12 min-h-[44px] rounded-xl bg-[var(--surface-container-low,#EBF6F4)] border border-border text-sm text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-ring focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:outline-none outline-none transition-all`
  }), localValue && /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      setLocalValue('');
      onChange('');
    },
    className: `absolute ${hasTrigger ? 'right-[68px]' : 'right-3'} top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5 rounded-md hover:bg-muted transition cursor-pointer`,
    title: "Limpar busca",
    "aria-label": "Limpar busca"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px]"
  }, "close")), filtersTrigger && /*#__PURE__*/React.createElement("span", {
    className: "absolute right-2 top-1/2 -translate-y-1/2",
    onClick: () => setIsOpen(false)
  }, filtersTrigger), /*#__PURE__*/React.createElement("div", {
    id: "search-suggestions",
    ref: dropdownListRef,
    role: "listbox",
    "aria-label": "Sugest\xF5es de busca",
    onScroll: handleDropdownScroll,
    className: "absolute z-50 left-0 right-0 top-full mt-2 bg-popover border border-border rounded-xl shadow-lg p-2 max-h-[380px] overflow-y-auto w-full"
  }, allSuggestions.map((item, index) => {
    if (!visibleSelectableItems.has(item.key)) return null;
    const selectableIdx = selectableIndexByKey.get(item.key);
    const isHighlighted = selectableIdx === highlightedIndex;
    const suggestionId = `suggestion-${index}`;
    if (item.type === 'section') {
      return /*#__PURE__*/React.createElement("div", {
        key: item.key,
        className: "px-2 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider border-b border-border"
      }, /*#__PURE__*/React.createElement("div", {
        className: "flex items-center justify-between"
      }, /*#__PURE__*/React.createElement("span", null, item.label), item.key === 'recent' && recentSearches.length > 0 && /*#__PURE__*/React.createElement("button", {
        onClick: handleClearRecent,
        className: "text-xs text-muted-foreground hover:text-foreground underline cursor-pointer",
        "aria-label": "Limpar hist\xF3rico recente"
      }, "Limpar")));
    }
    if (item.type === 'discipline') {
      const colors = getSubjectColors(item.value);
      return /*#__PURE__*/React.createElement("button", {
        key: item.key,
        id: suggestionId,
        role: "option",
        "aria-selected": isHighlighted,
        onClick: () => handleSelect(item),
        onMouseEnter: () => setHighlightedIndex(index),
        className: `w-full px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer flex items-center gap-2.5 ${isHighlighted ? 'bg-muted' : 'hover:bg-muted'} ${colors.bg} ${colors.text}`
      }, /*#__PURE__*/React.createElement("span", {
        "aria-hidden": "true",
        className: "material-symbols-outlined text-[18px]"
      }, colors.icon || 'school'), /*#__PURE__*/React.createElement("span", {
        className: "flex-1 text-left truncate"
      }, item.value));
    }
    if (item.type === 'class') {
      const cls = item.value;
      const icon = shiftIcon(cls.shift);
      return /*#__PURE__*/React.createElement("button", {
        key: item.key,
        id: suggestionId,
        role: "option",
        "aria-selected": isHighlighted,
        onClick: () => handleSelect(item),
        onMouseEnter: () => setHighlightedIndex(index),
        className: "w-full px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer flex items-center gap-2.5 hover:bg-muted"
      }, /*#__PURE__*/React.createElement("span", {
        "aria-hidden": "true",
        className: "material-symbols-outlined text-[18px] text-muted-foreground"
      }, icon), /*#__PURE__*/React.createElement("span", {
        className: "flex-1 text-left truncate font-medium"
      }, cls.name), cls.students_count && /*#__PURE__*/React.createElement("span", {
        className: "inline-flex items-center gap-1 text-xs text-muted-foreground"
      }, /*#__PURE__*/React.createElement("span", {
        "aria-hidden": "true",
        className: "material-symbols-outlined text-[14px]"
      }, "person"), cls.students_count));
    }
    if (item.type === 'skill') {
      return /*#__PURE__*/React.createElement("button", {
        key: item.key,
        id: suggestionId,
        role: "option",
        "aria-selected": isHighlighted,
        onClick: () => handleSelect(item),
        onMouseEnter: () => setHighlightedIndex(index),
        className: "w-full px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer flex items-center gap-2.5 hover:bg-muted"
      }, /*#__PURE__*/React.createElement("span", {
        "aria-hidden": "true",
        className: "material-symbols-outlined text-[18px] text-muted-foreground"
      }, "code"), /*#__PURE__*/React.createElement("span", {
        className: "flex-1 text-left truncate font-mono text-xs"
      }, item.value), /*#__PURE__*/React.createElement("span", {
        className: "text-xs text-muted-foreground uppercase tracking-wider"
      }, "BNCC"));
    }
    if (item.type === 'recent') {
      return /*#__PURE__*/React.createElement("button", {
        key: item.key,
        id: suggestionId,
        role: "option",
        "aria-selected": isHighlighted,
        onClick: () => handleSelect(item),
        onMouseEnter: () => setHighlightedIndex(index),
        className: "w-full px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer flex items-center gap-2.5 hover:bg-muted"
      }, /*#__PURE__*/React.createElement("span", {
        "aria-hidden": "true",
        className: "material-symbols-outlined text-[18px] text-muted-foreground"
      }, "history"), /*#__PURE__*/React.createElement("span", {
        className: "flex-1 text-left truncate"
      }, item.value));
    }
    return null;
  }), hasMoreItems && /*#__PURE__*/React.createElement("div", {
    className: "px-2 py-2 text-center text-xs text-muted-foreground border-t border-border"
  }, "Carregando mais sugest\xF5es...")));
}
if (typeof window !== 'undefined') {
  window.UnifiedSearchBar = UnifiedSearchBar;
}
var _default = exports.default = UnifiedSearchBar;
