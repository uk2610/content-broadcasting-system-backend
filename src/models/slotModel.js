const db = require("../config/db");

const createSlot = async ({ teacherId, subject, rotationDurationSeconds }) => {
  const query = `
    INSERT INTO content_slots (teacher_id, subject, rotation_duration_seconds)
    VALUES ($1, $2, $3)
    ON CONFLICT (teacher_id, subject)
    DO UPDATE SET rotation_duration_seconds = EXCLUDED.rotation_duration_seconds, updated_at = NOW()
    RETURNING *
  `;
  const { rows } = await db.query(query, [teacherId, subject, rotationDurationSeconds]);
  return rows[0];
};

const listSlotsByTeacher = async (teacherId) => {
  const query = `
    SELECT *
    FROM content_slots
    WHERE teacher_id = $1
    ORDER BY subject ASC
  `;
  const { rows } = await db.query(query, [teacherId]);
  return rows;
};

const findSlotById = async (slotId) => {
  const query = `SELECT * FROM content_slots WHERE id = $1`;
  const { rows } = await db.query(query, [slotId]);
  return rows[0] || null;
};

module.exports = {
  createSlot,
  listSlotsByTeacher,
  findSlotById
};
