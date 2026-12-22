// Tombstone de planos excluídos — impede ressurreição em merges.
// Script CLÁSSICO (sem import/export): carregado via <script> antes do app.jsx;
// expõe window.DeletedIds para uso em scripts text/babel.
//
// PERSISTENTE (localStorage): o boot re-mescla os planos semeados
// (INITIAL_RECENT_PLANS) por id para manter a vitrine de exemplo. Sem persistir
// o tombstone, um plano excluído (ex.: "plan-geo-rn") era re-adicionado a cada
// reload — "Deletar Plano" não era definitivo. Ver app.jsx (merges com
// !isDeleted) e DeleteConfirmModal.jsx (registra o id ao excluir).
(function () {
  var STORAGE_KEY = 'eduplan_deleted_plan_ids_v1';
  var deletedIds = new Set();

  function carregar() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsed.forEach(function (id) { if (id) deletedIds.add(String(id)); });
      }
    } catch (e) {
      // localStorage indisponível/corrompido: segue com o conjunto vazio
      // (comportamento anterior: nada é considerado excluído).
    }
  }

  function salvar() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(deletedIds)));
    } catch (e) { /* quota/modo privado: o tombstone fica só em memória */ }
  }

  function addDeletedId(id) { if (!id) return; deletedIds.add(String(id)); salvar(); }
  function removeDeletedId(id) { deletedIds.delete(String(id)); salvar(); }
  function isDeleted(id) { return deletedIds.has(String(id)); }
  function getDeletedIds() { return new Set(deletedIds); }

  carregar();
  window.DeletedIds = {
    isDeleted: isDeleted,
    addDeletedId: addDeletedId,
    removeDeletedId: removeDeletedId,
    getDeletedIds: getDeletedIds,
    deletedIds: deletedIds
  };
})();
