const { useEffect, useRef, useState, useCallback } = React;

function useFocusTrap(isActive) {
  const containerRef = useRef(null);
  const previousActiveElement = useRef(null);

  const getFocusableElements = useCallback(() => {
    if (!containerRef.current) return [];
    return containerRef.current.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
  }, []);

  useEffect(() => {
    if (!isActive) return;

    previousActiveElement.current = document.activeElement;
    const focusableElements = getFocusableElements();
    if (focusableElements.length > 0) {
      focusableElements[0].focus();
    }

    const handleKeyDown = (e) => {
      if (e.key !== 'Tab') return;

      const focusableElements = getFocusableElements();
      if (focusableElements.length === 0) return;

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];

      if (e.shiftKey) {
        if (document.activeElement === firstElement) {
          e.preventDefault();
          lastElement.focus();
        }
      } else {
        if (document.activeElement === lastElement) {
          e.preventDefault();
          firstElement.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (previousActiveElement.current) {
        previousActiveElement.current.focus();
      }
    };
  }, [isActive, getFocusableElements]);

  return containerRef;
}

function PresetModal({
  isOpen,
  onClose,
  onSave,
  suggestedShortcut,
  defaultName = '',
  presets = [],
  editingPreset = null,
}) {
  const isEditing = Boolean(editingPreset);
  const [name, setName] = useState(defaultName);
  const [shortcut, setShortcut] = useState(suggestedShortcut || (editingPreset?.shortcut || ''));
  const [error, setError] = useState('');
  const [touched, setTouched] = useState(false);
  const inputRef = useRef(null);

  const containerRef = useFocusTrap(isOpen);

  useEffect(() => {
    if (isOpen) {
      setName(defaultName);
      setShortcut(suggestedShortcut || (editingPreset?.shortcut || ''));
      setError('');
      setTouched(false);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [isOpen, defaultName, suggestedShortcut, editingPreset]);

  const validateName = useCallback((value) => {
    if (!value.trim()) return 'Nome é obrigatório';
    if (value.trim().length > 30) return 'Nome deve ter no máximo 30 caracteres';
    const trimmedValue = value.trim();
    const isDuplicate = presets.some(
      (p) => p.name.toLowerCase() === trimmedValue.toLowerCase() && p.id !== (editingPreset?.id || '')
    );
    if (isDuplicate) return 'Já existe uma predefinição com este nome';
    return '';
  }, [presets, editingPreset?.id]);

  const handleNameChange = useCallback((e) => {
    const value = e.target.value;
    setName(value);
    if (touched) {
      setError(validateName(value));
    }
  }, [touched, validateName]);

  const handleShortcutChange = useCallback((e) => {
    const value = e.target.value;
    if (value === '' || (Number(value) >= 1 && Number(value) <= 9)) {
      setShortcut(value === '' ? '' : Number(value));
    }
  }, []);

  const handleBlur = useCallback(() => {
    setTouched(true);
    setError(validateName(name));
  }, [name, validateName]);

  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const validationError = validateName(name);
      if (!validationError) {
        const shortcutValue = shortcut ? Number(shortcut) : undefined;
        onSave(name.trim(), shortcutValue);
      }
    }
  }, [name, shortcut, onClose, onSave, validateName]);

  useEffect(() => {
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      return () => document.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen, handleKeyDown]);

  const handleSave = useCallback(() => {
    const validationError = validateName(name);
    if (!validationError) {
      const shortcutValue = shortcut ? Number(shortcut) : undefined;
      onSave(name.trim(), shortcutValue);
    } else {
      setError(validationError);
      setTouched(true);
    }
  }, [name, shortcut, onSave, validateName]);

  if (!isOpen) return null;

  const modalTitleId = 'preset-modal-title';
  const modalDescId = 'preset-modal-desc';
  const title = isEditing ? 'Renomear predefinição' : 'Salvar predefinição';
  const description = isEditing
    ? 'Altere o nome e atalho desta predefinição'
    : 'Dê um nome para identificar este conjunto de filtros';

  return (
    <window.ModalBase
      onClose={onClose}
      size="sm"
      labelledBy={modalTitleId}
      describedBy={modalDescId}
    >
      <div ref={containerRef} className="p-6">
        <div className="mb-6">
          <h3 id={modalTitleId} className="font-extrabold text-lg text-foreground leading-tight">
            {title}
          </h3>
          <p id={modalDescId} className="text-xs text-muted-foreground mt-1">
            {description}
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <label htmlFor="preset-name" className="block text-xs font-medium text-muted-foreground mb-1.5">
              Nome da predefinição
            </label>
            <input
              ref={inputRef}
              id="preset-name"
              type="text"
              value={name}
              onChange={handleNameChange}
              onBlur={handleBlur}
              maxLength={30}
              placeholder="Ex: Matemática 7º Ano"
              className={`w-full px-3 py-2.5 rounded-lg border text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring transition-colors ${
                error ? 'border-destructive' : 'border-border'
              }`}
              aria-invalid={error ? 'true' : 'false'}
              aria-describedby={error ? 'preset-name-error' : undefined}
            />
            {error && (
              <p id="preset-name-error" className="mt-1.5 text-xs text-destructive" role="alert">
                {error}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="preset-shortcut" className="block text-xs font-medium text-muted-foreground mb-1.5">
              Atalho de teclado (opcional)
            </label>
            <div className="flex items-center gap-2">
              <input
                id="preset-shortcut"
                type="number"
                min="1"
                max="9"
                value={shortcut}
                onChange={handleShortcutChange}
                className="w-20 px-3 py-2.5 rounded-lg border border-border text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring transition-colors text-center"
                aria-label="Número do atalho Alt+1 a Alt+9"
              />
              <span className="text-sm text-muted-foreground px-2">
                {shortcut ? `Alt+${shortcut}` : 'Alt+1 a Alt+9'}
              </span>
              {suggestedShortcut && !shortcut && (
                <span className="text-xs text-muted-foreground italic">
                  Sugerido: Alt+{suggestedShortcut}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-border">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-full border border-border text-foreground font-bold text-sm hover:bg-muted transition cursor-pointer min-h-[44px] md:min-h-[48px]"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-5 py-2.5 rounded-full bg-primary hover:brightness-95 text-primary-foreground font-bold text-sm transition flex items-center gap-1.5 cursor-pointer min-h-[44px] md:min-h-[48px]"
            disabled={error || !name.trim()}
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[16px]">save</span>
            Salvar
          </button>
        </div>
      </div>
    </window.ModalBase>
  );
}

if (typeof window !== 'undefined') {
  window.PresetModal = PresetModal;
}

export default PresetModal;