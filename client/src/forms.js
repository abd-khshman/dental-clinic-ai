// Shared by the forms that edit something already saved.

// Returns only the fields that the user changed. If someone else has just edited another field,
// their change is kept, because we do not send the old value of that field.
export function findChanges(oldValues, newValues) {
  const changes = {};
  for (const name of Object.keys(newValues)) {
    if (newValues[name] !== oldValues[name]) changes[name] = newValues[name];
  }
  return changes;
}
