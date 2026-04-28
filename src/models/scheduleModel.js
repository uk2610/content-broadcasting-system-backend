const db = require("../config/db");

const replaceSlotSchedule = async ({ slotId, contentIds }) => {
  const client = await db.getClient();

  try {
    await client.query("BEGIN");
    await client.query("DELETE FROM content_schedule WHERE slot_id = $1", [slotId]);

    for (let index = 0; index < contentIds.length; index += 1) {
      const contentId = contentIds[index];
      await client.query(
        `
          INSERT INTO content_schedule (slot_id, content_id, sequence_order, is_active)
          VALUES ($1, $2, $3, TRUE)
        `,
        [slotId, contentId, index + 1]
      );
    }

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

const listScheduleForSlot = async (slotId) => {
  const query = `
    SELECT sch.id, sch.slot_id, sch.content_id, sch.sequence_order, sch.is_active,
           c.title, c.status, c.start_time, c.end_time, c.rotation_duration_seconds
    FROM content_schedule sch
    JOIN content c ON c.id = sch.content_id
    WHERE sch.slot_id = $1
    ORDER BY sch.sequence_order ASC
  `;

  const { rows } = await db.query(query, [slotId]);
  return rows;
};

const countActiveSchedulesByContentId = async (contentId) => {
  const query = `
    SELECT COUNT(*)::int AS count
    FROM content_schedule
    WHERE content_id = $1 AND is_active = TRUE
  `;
  const { rows } = await db.query(query, [contentId]);
  return rows[0].count;
};

module.exports = {
  replaceSlotSchedule,
  listScheduleForSlot,
  countActiveSchedulesByContentId
};
