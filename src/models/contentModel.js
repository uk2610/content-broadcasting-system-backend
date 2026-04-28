const db = require("../config/db");

const createContent = async ({
  teacherId,
  title,
  subject,
  description,
  filePath,
  fileMimeType,
  fileSize,
  startTime,
  endTime,
  rotationDurationSeconds
}) => {
  const query = `
    INSERT INTO content (
      teacher_id, title, subject, description, file_path, file_mime_type,
      file_size, start_time, end_time, rotation_duration_seconds, status
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'uploaded')
    RETURNING *
  `;

  const values = [
    teacherId,
    title,
    subject,
    description,
    filePath,
    fileMimeType,
    fileSize,
    startTime,
    endTime,
    rotationDurationSeconds
  ];

  const { rows } = await db.query(query, values);
  return rows[0];
};

const moveToPending = async ({ contentId, teacherId }) => {
  const query = `
    UPDATE content
    SET status = 'pending', updated_at = NOW()
    WHERE id = $1 AND teacher_id = $2 AND status = 'uploaded'
    RETURNING *
  `;
  const { rows } = await db.query(query, [contentId, teacherId]);
  return rows[0] || null;
};

const findById = async (id) => {
  const query = `SELECT * FROM content WHERE id = $1`;
  const { rows } = await db.query(query, [id]);
  return rows[0] || null;
};

const listByTeacher = async ({ teacherId, status, subject, limit, offset }) => {
  const filters = ["teacher_id = $1"];
  const values = [teacherId];

  if (status) {
    values.push(status);
    filters.push(`status = $${values.length}`);
  }

  if (subject) {
    values.push(subject);
    filters.push(`subject = $${values.length}`);
  }

  values.push(limit, offset);

  const query = `
    SELECT *
    FROM content
    WHERE ${filters.join(" AND ")}
    ORDER BY created_at DESC
    LIMIT $${values.length - 1} OFFSET $${values.length}
  `;

  const { rows } = await db.query(query, values);
  return rows;
};

const listForReview = async ({ status = "pending", limit, offset }) => {
  const query = `
    SELECT c.*, u.name AS teacher_name, u.email AS teacher_email
    FROM content c
    JOIN users u ON u.id = c.teacher_id
    WHERE c.status = $1
    ORDER BY c.created_at ASC
    LIMIT $2 OFFSET $3
  `;
  const { rows } = await db.query(query, [status, limit, offset]);
  return rows;
};

const approveContent = async ({ contentId, principalId }) => {
  const query = `
    UPDATE content
    SET status = 'approved', approved_by = $2, approved_at = NOW(), rejection_reason = NULL, updated_at = NOW()
    WHERE id = $1 AND status = 'pending'
    RETURNING *
  `;
  const { rows } = await db.query(query, [contentId, principalId]);
  return rows[0] || null;
};

const rejectContent = async ({ contentId, principalId, reason }) => {
  const query = `
    UPDATE content
    SET status = 'rejected', approved_by = $2, approved_at = NOW(), rejection_reason = $3, updated_at = NOW()
    WHERE id = $1 AND status = 'pending'
    RETURNING *
  `;
  const { rows } = await db.query(query, [contentId, principalId, reason]);
  return rows[0] || null;
};

const getApprovedScheduledByTeacher = async (teacherId) => {
  const query = `
    SELECT
      cs.id AS slot_id,
      cs.subject,
      cs.rotation_duration_seconds AS slot_rotation_duration_seconds,
      sch.sequence_order,
      c.id AS content_id,
      c.title,
      c.description,
      c.file_path,
      c.file_mime_type,
      c.start_time,
      c.end_time,
      c.rotation_duration_seconds,
      c.teacher_id
    FROM content_slots cs
    JOIN content_schedule sch ON sch.slot_id = cs.id AND sch.is_active = TRUE
    JOIN content c ON c.id = sch.content_id
    WHERE cs.teacher_id = $1
      AND c.status = 'approved'
      AND c.start_time <= NOW()
      AND c.end_time >= NOW()
    ORDER BY cs.subject ASC, sch.sequence_order ASC
  `;

  const { rows } = await db.query(query, [teacherId]);
  return rows;
};

module.exports = {
  createContent,
  moveToPending,
  findById,
  listByTeacher,
  listForReview,
  approveContent,
  rejectContent,
  getApprovedScheduledByTeacher
};
