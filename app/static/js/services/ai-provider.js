// AI Provider Interface — Estratégia de provedores mistos (Local + Cloud)

// ── Interface base para todos os provedores de IA ──
export class AIProvider {
  /**
   * Verificar se o provedor está disponível no ambiente atual.
   * Retorna objeto com { available, status, supported, message, ... }
   */
  async checkAvailability() {
    throw new Error('Not implemented: override checkAvailability()');
  }

  /**
   * Gerar objetivos de aprendizagem.
   * @param {Object} params - Parâmetros: skill_codes, theme, target_grade, subject, bloom_level, document_text, filename, provider
   * @returns {Promise<Object[]>} Array de objetivos {codigo, descricao, bloomLevel, bloomLabel, verbo}
   */
  async generateObjectives(params) {
    throw new Error('Not implemented: override generateObjectives()');
  }

  /**
   * Gerar plano de aula.
   * @param {Object} params - Parâmetros completos do plano
   * @returns {Promise<Object>} Plano de aula estruturado
   */
  async generateLessonPlan(params) {
    throw new Error('Not implemented: override generateLessonPlan()');
  }

  /**
   * Gerar material didático.
   * @param {Object} params - Parâmetros: type, theme, series, discipline, duration, methodology, bloom_level, rag_context
   * @returns {Promise<Object>} Material didático estruturado
   */
  async generateMaterial(params) {
    throw new Error('Not implemented: override generateMaterial()');
  }

  /**
   * Refinar um campo individual usando IA.
   * @param {Object} params - Parâmetros: field, value, context, schemaConstraint
   * @returns {Promise<Object>} Campo refinado
   */
  async refineField(params) {
    throw new Error('Not implemented: override refineField()');
  }

  /**
   * Fazer upload de contexto (documento PDF/texto enriquecedor).
   * @param {File|FormData} file - Arquivo ou FormData com o documento
   * @returns {Promise<Object>} { doc_id, filename, text, pages, tables_count, markdown }
   */
  async uploadContext(file) {
    throw new Error('Not implemented: override uploadContext()');
  }

  /**
   * Registro de progresso em tempo real (download, streaming).
   * @callback onProgress
   * @param {Object} progress - { type: 'download'|'stream', percent, loaded, total, chunk, fullText }
   */
  onProgress(cb) {
    this._progressCb = cb;
  }

  /**
   * Disparar evento de progresso internamente.
   * @param {Object} progress - Ver schema do onProgress acima
   */
  _triggerProgress(progress) {
    if (this._progressCb && typeof this._progressCb === 'function') {
      this._progressCb(progress);
    }
  }
}

// ── Exportações auxiliares de tipos/constantes ──
export const AIProviderName = {
  CHROME: 'chrome',
  LOCAL: 'local',
  CLOUD: 'cloud',
  AUTO: 'auto',
};

export default AIProvider;