// ============================================================
// MODAL DE BACKUP & RESTAURAÇÃO (.JSON) — Twitter/X
// ============================================================
window.BackupModal = function BackupModal({
  isBackupModalOpen,
  setIsBackupModalOpen,
  savedPlans,
  isProcessingBackup,
  backupDragActive,
  setBackupDragActive,
  backupPreviewData,
  setBackupPreviewData,
  backupImportFile,
  setBackupImportFile,
  backupError,
  setBackupError,
  backupImportMode,
  setBackupImportMode,
  handleExportBackupJSON,
  handleFileSelection,
  handleImportBackupJSON
}) {
  if (!isBackupModalOpen) return null;

  return (
    <window.ModalBase
      onClose={() => {
        if (!isProcessingBackup) {
          setIsBackupModalOpen(false);
          setBackupPreviewData(null);
          setBackupImportFile(null);
          setBackupError(null);
        }
      }}
      size="2xl"
      labelledBy="backup-title"
      panelClassName="flex flex-col"
    >
        <div className="px-6 py-4 border-b border-border flex justify-between items-center">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-accent text-primary flex items-center justify-center">
              <span aria-hidden="true" className="material-symbols-outlined text-[24px]">backup_table</span>
            </div>
            <div>
              <h2 id="backup-title" className="font-extrabold text-lg sm:text-xl text-foreground leading-tight">
                Central de Backup &amp; Restauração
              </h2>
              <p className="text-xs text-muted-foreground">
                Exporte, importe e preserve todos os seus planos de aula BNCC
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              setIsBackupModalOpen(false);
              setBackupPreviewData(null);
              setBackupImportFile(null);
              setBackupError(null);
            }}
            disabled={isProcessingBackup}
            className="text-muted-foreground hover:text-foreground p-2 rounded-full hover:bg-muted transition cursor-pointer"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="p-6 space-y-6 overflow-y-auto flex-1 custom-scrollbar text-xs">
          {backupError && (
            <div className="p-4 bg-destructive/10 border border-destructive/30 rounded-2xl flex items-start gap-3 text-destructive">
              <span aria-hidden="true" className="material-symbols-outlined text-[20px] shrink-0 mt-0.5">error</span>
              <div className="flex-1 text-xs">
                <p className="font-bold">Não foi possível processar o arquivo</p>
                <p className="mt-0.5 opacity-90">{backupError}</p>
              </div>
            </div>
          )}

          <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-accent text-primary flex items-center justify-center">
                  <span aria-hidden="true" className="material-symbols-outlined text-[18px]">file_download</span>
                </div>
                <div>
                  <h4 className="font-bold text-sm text-foreground">Exportar Acervo Atual</h4>
                  <p className="text-muted-foreground text-xs">
                    Gera um arquivo <code className="font-mono bg-muted px-1 py-0.5 rounded border border-border">.json</code> contendo todos os seus planos catalogados
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 bg-accent text-primary rounded-full font-bold text-xs shrink-0">
                {savedPlans.length} {savedPlans.length === 1 ? 'plano' : 'planos'}
              </span>
            </div>

            <div className="pt-2 flex items-center justify-between">
              <div className="text-xs text-muted-foreground">
                Esquema estruturado: <strong>v3.35 (JSON Oficial)</strong>
              </div>
              <button
                type="button"
                onClick={handleExportBackupJSON}
                className="px-4 py-2.5 rounded-full bg-primary hover:brightness-95 text-primary-foreground font-bold text-xs transition flex items-center gap-2 cursor-pointer"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[18px]">download</span>
                <span>Baixar Backup (.json)</span>
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-accent text-primary flex items-center justify-center">
                <span aria-hidden="true" className="material-symbols-outlined text-[18px]">upload_file</span>
              </div>
              <div>
                <h4 className="font-bold text-sm text-foreground">Restaurar / Importar Planos</h4>
                <p className="text-muted-foreground text-xs">
                  Arraste ou selecione um backup exportado anteriormente
                </p>
              </div>
            </div>

            <div
              onDragOver={(e) => { e.preventDefault(); setBackupDragActive(true); }}
              onDragLeave={(e) => { e.preventDefault(); setBackupDragActive(false); }}
              onDrop={(e) => {
                e.preventDefault();
                setBackupDragActive(false);
                if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                  handleFileSelection(e.dataTransfer.files[0]);
                }
              }}
              onClick={() => document.getElementById('eduplan-backup-file-input').click()}
              className={`border-2 border-dashed rounded-2xl p-6 sm:p-8 text-center cursor-pointer transition-all duration-200 flex flex-col items-center justify-center gap-2.5 ${
                backupDragActive
                  ? 'border-primary bg-accent/60 scale-[1.01]'
                  : 'border-border hover:border-primary/50 bg-muted/30'
              }`}
            >
              <input
                id="eduplan-backup-file-input"
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    handleFileSelection(e.target.files[0]);
                  }
                }}
              />
              <div className="w-12 h-12 rounded-full bg-accent text-primary flex items-center justify-center">
                <span aria-hidden="true" className="material-symbols-outlined text-[28px]">cloud_upload</span>
              </div>
              <div>
                <p className="font-bold text-foreground text-sm">
                  {backupImportFile ? backupImportFile.name : 'Arraste e solte o arquivo .json aqui'}
                </p>
                <p className="text-muted-foreground text-xs mt-0.5">
                  ou clique para navegar no seu computador
                </p>
              </div>
            </div>

            {backupPreviewData && (
              <div className="rounded-2xl bg-muted/50 border border-border p-4 space-y-3.5">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <div>
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#00b87a] flex items-center gap-1">
                      <span aria-hidden="true" className="material-symbols-outlined text-[14px]">check_circle</span> Arquivo Verificado
                    </span>
                    <h5 className="font-bold text-sm text-foreground mt-0.5">
                      {backupPreviewData.total_plans} {backupPreviewData.total_plans === 1 ? 'plano encontrado' : 'planos encontrados'}
                    </h5>
                  </div>
                  <div className="text-right text-xs text-muted-foreground">
                    <div>Origem: <strong>{backupPreviewData.app} v{backupPreviewData.version}</strong></div>
                    <div>Data: {backupPreviewData.export_date}</div>
                  </div>
                </div>

                {backupPreviewData.samplePlans && backupPreviewData.samplePlans.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold text-muted-foreground">
                      Exemplos de planos no arquivo:
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {backupPreviewData.samplePlans.map((sp, idx) => (
                        <div key={idx} className="p-2 bg-background rounded-xl border border-border text-xs">
                          <p className="font-bold text-foreground truncate">{sp.tema || 'Sem título'}</p>
                          <p className="text-muted-foreground text-xs truncate">{sp.disciplina} • {sp.serie}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-border space-y-2">
                  <span className="font-bold text-muted-foreground text-xs">Modo de Restauração:</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className={`p-3 rounded-xl border cursor-pointer transition-all flex items-start gap-2.5 ${
                      backupImportMode === 'merge'
                        ? 'border-primary bg-accent/60 text-foreground ring-1 ring-primary/40'
                        : 'border-border bg-background text-muted-foreground'
                    }`}>
                      <input
                        type="radio"
                        name="importMode"
                        value="merge"
                        checked={backupImportMode === 'merge'}
                        onChange={() => setBackupImportMode('merge')}
                        className="mt-0.5 text-primary focus:ring-ring"
                      />
                      <div>
                        <div className="font-bold text-xs text-foreground">Mesclar (Recomendado)</div>
                        <div className="text-xs text-muted-foreground">Adiciona os novos planos e atualiza existentes sem perder seu acervo atual.</div>
                      </div>
                    </label>

                    <label className={`p-3 rounded-xl border cursor-pointer transition-all flex items-start gap-2.5 ${
                      backupImportMode === 'replace'
                        ? 'border-[#f7b928] bg-[#f7b928]/10 text-foreground ring-1 ring-[#f7b928]/50'
                        : 'border-border bg-background text-muted-foreground'
                    }`}>
                      <input
                        type="radio"
                        name="importMode"
                        value="replace"
                        checked={backupImportMode === 'replace'}
                        onChange={() => setBackupImportMode('replace')}
                        className="mt-0.5 text-[#f7b928] focus:ring-ring"
                      />
                      <div>
                        <div className="font-bold text-xs text-foreground">Substituir Tudo</div>
                        <div className="text-xs text-muted-foreground">Substitui completamente todo o acervo atual pelos planos deste arquivo.</div>
                      </div>
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="px-5 py-4 bg-muted/40 border-t border-border flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setIsBackupModalOpen(false);
              setBackupPreviewData(null);
              setBackupImportFile(null);
              setBackupError(null);
            }}
            disabled={isProcessingBackup}
            className="px-5 py-2.5 rounded-full border border-border text-xs font-bold text-foreground hover:bg-muted transition cursor-pointer"
          >
            Cancelar
          </button>

          <div className="flex items-center gap-2">
            {backupPreviewData && (
              <button
                type="button"
                disabled={isProcessingBackup}
                onClick={() => handleImportBackupJSON(backupPreviewData.rawContent, backupImportMode)}
                className="px-6 py-2.5 rounded-full bg-[#00b87a] hover:brightness-95 text-white font-bold text-xs transition flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isProcessingBackup ? (
                  <>
                    <span aria-hidden="true" className="material-symbols-outlined text-[16px] animate-spin">progress_activity</span>
                    <span>Importando Planos...</span>
                  </>
                ) : (
                  <>
                    <span aria-hidden="true" className="material-symbols-outlined text-[16px]">system_update_alt</span>
                    <span>Confirmar e Importar {backupPreviewData.total_plans} Planos</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

    </window.ModalBase>
  );
};
