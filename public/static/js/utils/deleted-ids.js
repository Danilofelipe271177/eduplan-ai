// Tombstone de planos excluídos — impede ressurreição em merges.
// Script CLÁSSICO (sem import/export): carregado via <script> antes do app.jsx;
// expõe window.DeletedIds para uso em scripts text/babel.
(function () {
  var deletedIds = new Set();
  function addDeletedId(id) { deletedIds.add(id); }
  function removeDeletedId(id) { deletedIds.delete(id); }
  function isDeleted(id) { return deletedIds.has(id); }
  function getDeletedIds() { return new Set(deletedIds); }
  window.DeletedIds = {
    isDeleted: isDeleted,
    addDeletedId: addDeletedId,
    removeDeletedId: removeDeletedId,
    getDeletedIds: getDeletedIds,
    deletedIds: deletedIds
  };
})();
