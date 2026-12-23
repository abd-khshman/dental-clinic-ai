// Records who did what. Pass the client from withTransaction,
// so the change and its audit row are saved together.
export async function logAudit(client, { userId, action, entity, entityId, changes = null }) {
  await client.query(
    `INSERT INTO audit_log (user_id, action, entity, entity_id, changes)
     VALUES ($1, $2, $3, $4, $5)`,
    [userId, action, entity, entityId, changes],
  );
}

// Returns only the fields that are really different,
// e.g. { phone: { old: '0790000000', new: '0791234567' } }
export function findChanges(oldRow, newValues) {
  const changes = {};

  for (const field of Object.keys(newValues)) {
    const newValue = newValues[field] || null; // empty text becomes NULL
    if (newValue !== oldRow[field]) {
      changes[field] = { old: oldRow[field], new: newValue };
    }
  }

  return changes;
}
