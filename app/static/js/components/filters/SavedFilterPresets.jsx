const { useState, useEffect, useCallback, useRef } = React;

function SavedFilterPresets({
  presets = [],
  currentFilters,
  onSavePreset,
  onLoadPreset,
  onDeletePreset,
  getNextShortcut,
}) {
  const [showModal, setShowModal] = useState(false);
  const [editingPreset, setEditingPreset] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [suggestedShortcut, setSuggestedShortcut] = useState(() => getNextShortcut?.() || null);

  useEffect(() => {
    setSuggestedShortcut(getNextShortcut?.() || null);
  }, [presets, getNextShortcut]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.altKey && e.key >= '1' && e.key <= '9') {
        const shortcutNum = parseInt(e.key, 10);
        const preset = presets.find(p => p.shortcut === shortcutNum);
        if (preset) {
          e.preventDefault();
          onLoadPreset?.(preset);
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [presets, onLoadPreset]);

  const handleSaveClick = useCallback(() => {
    const defaultName = `Filtro salvo em ${new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`;
    setShowModal(true);
  }, []);

  const handleModalSave = useCallback((name, shortcut) => {
    onSavePreset?.(name, currentFilters, shortcut);
    setShowModal(false);
  }, [onSavePreset, currentFilters]);

  const handleModalClose = useCallback(() => {
    setShowModal(false);
  }, []);

  const handleLoadPreset = useCallback((preset) => {
    onLoadPreset?.(preset);
  }, [onLoadPreset]);

  const handleDeletePreset = useCallback((id) => {
    if (window.confirm('Tem certeza que deseja excluir esta predefinição?')) {
      onDeletePreset?.(id);
    }
  }, [onDeletePreset]);

  const handleRenameClick = useCallback((preset) => {
    setEditingPreset(preset);
    setRenameValue(preset.name);
  }, []);

  const handleRenameSave = useCallback(() => {
    if (editingPreset && renameValue.trim() && renameValue !== editingPreset.name) {
      const updatedPreset = { ...editingPreset, name: renameValue.trim() };
      const updatedPresets = presets.map(p => p.id === editingPreset.id ? updatedPreset : p);
      localStorage.setItem('eduplan:saved-presets', JSON.stringify(updatedPresets));
      window.dispatchEvent(new StorageEvent('storage', { key: 'eduplan:saved-presets' }));
    }
    setEditingPreset(null);
    setRenameValue('');
  }, [editingPreset, renameValue, presets]);

  const handleRenameCancel = useCallback(() => {
    setEditingPreset(null);
    setRenameValue('');
  }, []);

  const handleRenameKeyDown = useCallback((e) => {
    if (e.key === 'Enter') {
      handleRenameSave();
    } else if (e.key === 'Escape') {
      handleRenameCancel();
    }
  }, [handleRenameSave, handleRenameCancel]);

  if (presets.length === 0 && !showModal) {
    return (
      <div className="space-y-2" role="group" aria-label="Predefinições salvas">
        <button
          type="button"
          onClick={handleSaveClick}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-semibold text-primary bg-primary/10 border border-primary/20 hover:bg-primary/15 transition-colors cursor-pointer min-h-[44px] md:min-h-[48px]"
          aria-label="Salvar filtros atuais como predefinição"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-[16px]">bookmark_add</span>
          <span>Salvar filtro atual</span>
        </button>
        <p className="text-xs text-muted-foreground text-center py-2">
          Nenhuma predefinição salva ainda
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2" role="group" aria-label="Predefinições salvas">
      {presets.map((preset) => (
        <div
          key={preset.id}
          className="flex items-center justify-between gap-2 p-2 rounded-lg bg-muted/50 border border-border hover:bg-muted transition-colors"
        >
          <div className="flex-1 min-w-0">
            {editingPreset?.id === preset.id ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  onKeyDown={handleRenameKeyDown}
                  onBlur={handleRenameSave}
                  maxLength={30}
                  autoFocus
                  className="flex-1 px-2 py-1 text-sm border border-border rounded bg-background focus:outline-none focus:ring-2 focus:ring-ring min-w-0"
                  aria-label="Editar nome da predefinição"
                />
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <span className="font-body-sm text-body-sm font-medium text-foreground truncate">{preset.name}</span>
                {preset.shortcut && (
                  <span className="inline-flex items-center justify-center w-6 h-5 rounded text-xs font-bold bg-primary/10 text-primary border border-primary/20"
                    aria-label={`Atalho: Alt+${preset.shortcut}`}
                    title={`Atalho: Alt+${preset.shortcut}`}
                  >
                    {preset.shortcut}
                  </span>
                )}
              </div>
            )}
            {!editingPreset && (
              <div className="text-xs text-muted-foreground mt-0.5">
                {new Date(preset.createdAt).toLocaleDateString('pt-BR')}
              </div>
            )}
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
            {!editingPreset ? (
              <>
                <button
                  onClick={() => handleLoadPreset(preset)}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-background transition-colors min-h-[44px] md:min-h-[48px] min-w-[44px] md:min-w-[48px] flex items-center justify-center"
                  aria-label={`Carregar predefinição ${preset.name}`}
                  title="Carregar"
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[16px]">download</span>
                </button>
                <button
                  onClick={() => handleRenameClick(preset)}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-background transition-colors min-h-[44px] md:min-h-[48px] min-w-[44px] md:min-w-[48px] flex items-center justify-center"
                  aria-label={`Renomear predefinição ${preset.name}`}
                  title="Renomear"
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[16px]">edit</span>
                </button>
                <button
                  onClick={() => handleDeletePreset(preset.id)}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-[#f4245e]/10 transition-colors min-h-[44px] md:min-h-[48px] min-w-[44px] md:min-w-[48px] flex items-center justify-center"
                  aria-label={`Excluir predefinição ${preset.name}`}
                  title="Excluir"
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[16px]">delete</span>
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={handleRenameSave}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors min-h-[44px] md:min-h-[48px] min-w-[44px] md:min-w-[48px] flex items-center justify-center"
                  aria-label="Salvar novo nome"
                  title="Salvar"
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[16px]">check</span>
                </button>
                <button
                  onClick={handleRenameCancel}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-background transition-colors min-h-[44px] md:min-h-[48px] min-w-[44px] md:min-w-[48px] flex items-center justify-center"
                  aria-label="Cancelar edição"
                  title="Cancelar"
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[16px]">close</span>
                </button>
              </>
            )}
          </div>
        </div>
      ))}

      <button
        type="button"
        onClick={handleSaveClick}
        disabled={editingPreset !== null}
        className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-semibold text-primary bg-primary/10 border border-primary/20 hover:bg-primary/15 transition-colors cursor-pointer min-h-[44px] md:min-h-[48px] disabled:opacity-50 disabled:cursor-not-allowed"
        aria-label="Salvar filtros atuais como predefinição"
      >
        <span aria-hidden="true" className="material-symbols-outlined text-[16px]">bookmark_add</span>
        <span>Salvar filtro atual</span>
      </button>

      <PresetModal
        isOpen={showModal}
        onClose={handleModalClose}
        onSave={handleModalSave}
        suggestedShortcut={suggestedShortcut}
        defaultName={`Filtro salvo em ${new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`}
      />
    </div>
  );
}

if (typeof window !== 'undefined') {
  window.SavedFilterPresets = SavedFilterPresets;
}

export default SavedFilterPresets;