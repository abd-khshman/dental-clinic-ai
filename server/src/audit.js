// Records who did what. Pass the client from withTransaction,
// so the change and its audit row are saved together.
export async function logAudit(client, { userId, action, entity, entityId, changes = null }) {
  await client.query(
    `INSERT INTO audit_log (user_id, action, entity, entity_id, changes)
     VALUES ($1, $2, $3, $4, $5)`,
    [userId, action, entity, entityId, changes],
  );
}
