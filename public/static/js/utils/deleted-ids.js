// Utilities para tombstone de planos excluídos — impede ressurreição em merges
export const deletedIds = new Set();

export function addDeletedId(id) {
  deletedIds.add(id);
}

export function removeDeletedId(id) {
  deletedIds.delete(id);
}

export function isDeleted(id) {
  return deletedIds.has(id);
}

export function getDeletedIds() {
  return new Set(deletedIds);
}