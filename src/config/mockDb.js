const crypto = require("crypto");

const generateUUID = () => crypto.randomUUID();

const mockDb = {
  users: [
    {
      id: "550e8400-e29b-41d4-a716-446655440001",
      name: "Alice Teacher",
      email: "alice@example.com",
      password_hash: "$2b$12$6RF6Yesm4utzAKqbHlLsoupyQGUZ/HfUlXADMSkBU8pYoWpWofG4C",
      role: "teacher",
      created_at: new Date(),
      updated_at: new Date()
    },
    {
      id: "550e8400-e29b-41d4-a716-446655440002",
      name: "Bob Principal",
      email: "bob@example.com",
      password_hash: "$2b$12$6RF6Yesm4utzAKqbHlLsoupyQGUZ/HfUlXADMSkBU8pYoWpWofG4C",
      role: "principal",
      created_at: new Date(),
      updated_at: new Date()
    }
  ],
  content: [],
  content_slots: [],
  content_schedule: []
};

const parseDate = (input) => {
  if (typeof input === "string") return new Date(input);
  if (input instanceof Date) return input;
  return new Date(input);
};

// Alternative direct slot management (bypasses SQL query parsing for reliability)
const slotCache = {};
const scheduleCache = {}; // Keyed by slotId

const mockSlotOps = {
  createSlot: (teacherId, subject, rotationSeconds) => {
    const key = `${teacherId}:${subject}`;
    if (!slotCache[key]) {
      slotCache[key] = {
        id: generateUUID(),
        teacher_id: teacherId,
        subject,
        rotation_duration_seconds: rotationSeconds,
        created_at: new Date(),
        updated_at: new Date()
      };
    } else {
      slotCache[key].rotation_duration_seconds = rotationSeconds;
      slotCache[key].updated_at = new Date();
    }
    return slotCache[key];
  },
  
  listSlotsByTeacher: (teacherId) => {
    return Object.values(slotCache).filter(s => s.teacher_id === teacherId).sort((a, b) => a.subject.localeCompare(b.subject));
  },
  
  getSlotById: (slotId) => {
    return Object.values(slotCache).find(s => s.id === slotId);
  }
};

const mockScheduleOps = {
  replaceSchedule: (slotId, contentIds) => {
    scheduleCache[slotId] = (contentIds || []).map((contentId, idx) => ({
      id: generateUUID(),
      slot_id: slotId,
      content_id: contentId,
      sequence_order: idx + 1,
      is_active: true,
      created_at: new Date(),
      updated_at: new Date()
    }));
  },
  
  countActiveSchedulesForContent: (contentId) => {
    let count = 0;
    Object.values(scheduleCache).forEach(schedules => {
      schedules.forEach(s => {
        if (s.content_id === contentId && s.is_active) count++;
      });
    });
    return count;
  }
};

const mockQuery = async (text, params = []) => {
  try {
    text = text.trim();

    if (text === "SELECT 1") {
      return { rows: [{ "?column?": 1 }], rowCount: 1 };
    }

    if (text.includes("CREATE EXTENSION") || text.includes("CREATE TYPE") || text.includes("CREATE TABLE") || text.includes("CREATE INDEX")) {
      return { rows: [], rowCount: 0 };
    }

    // SLOT OPERATIONS - Using direct cache instead of SQL parsing
    if (text.includes("INSERT INTO content_slots")) {
      const [teacherId, subject, rotationDuration] = params;
      const slot = mockSlotOps.createSlot(teacherId, subject, rotationDuration);
      return { rows: [slot], rowCount: 1 };
    }

    if (text.includes("SELECT") && text.includes("FROM content_slots") && text.includes("WHERE teacher_id")) {
      const teacherId = params[0];
      const slots = mockSlotOps.listSlotsByTeacher(teacherId);
      return { rows: slots, rowCount: slots.length };
    }

    if (text.includes("SELECT") && text.includes("FROM content_slots") && text.includes("WHERE id")) {
      const id = params[0];
      const slot = mockSlotOps.getSlotById(id);
      return { rows: slot ? [slot] : [], rowCount: slot ? 1 : 0 };
    }

    if (text.includes("INSERT INTO users")) {
      const [name, email, passwordHash, role] = params;
      const user = {
        id: generateUUID(),
        name,
        email: email.toLowerCase(),
        password_hash: passwordHash,
        role,
        created_at: new Date(),
        updated_at: new Date()
      };
      mockDb.users.push(user);
      const { password_hash, ...safeUser } = user;
      return { rows: [safeUser], rowCount: 1 };
    }

    if (text.includes("SELECT") && text.includes("FROM users") && text.includes("WHERE email")) {
      const email = params[0].toLowerCase();
      const user = mockDb.users.find((u) => u.email === email);
      return { rows: user ? [user] : [], rowCount: user ? 1 : 0 };
    }

    if (text.includes("SELECT") && text.includes("FROM users") && text.includes("WHERE id")) {
      const id = params[0];
      const user = mockDb.users.find((u) => u.id === id);
      if (!user) return { rows: [], rowCount: 0 };
      const { password_hash, ...safeUser } = user;
      return { rows: [safeUser], rowCount: 1 };
    }

    if (text.includes("INSERT INTO content (")) {
      const [teacherId, title, subject, description, filePath, fileMimeType, fileSize, startTime, endTime, rotationDuration] = params;
      const content = {
        id: generateUUID(),
        teacher_id: teacherId,
        title,
        subject,
        description,
        file_path: filePath,
        file_mime_type: fileMimeType,
        file_size: fileSize,
        start_time: parseDate(startTime),
        end_time: parseDate(endTime),
        rotation_duration_seconds: rotationDuration,
        status: "uploaded",
        approved_by: null,
        approved_at: null,
        rejection_reason: null,
        created_at: new Date(),
        updated_at: new Date()
      };
      mockDb.content.push(content);
      return { rows: [content], rowCount: 1 };
    }

    if (text.includes("UPDATE content") && text.includes("status = 'approved'")) {
      const [contentId, principalId] = params;
      const content = mockDb.content.find((c) => c.id === contentId && c.status === "pending");
      if (!content) return { rows: [], rowCount: 0 };
      content.status = "approved";
      content.approved_by = principalId;
      content.approved_at = new Date();
      content.rejection_reason = null;
      content.updated_at = new Date();
      return { rows: [content], rowCount: 1 };
    }

    if (text.includes("UPDATE content") && text.includes("status = 'rejected'")) {
      const [contentId, principalId, reason] = params;
      const content = mockDb.content.find((c) => c.id === contentId && c.status === "pending");
      if (!content) return { rows: [], rowCount: 0 };
      content.status = "rejected";
      content.approved_by = principalId;
      content.approved_at = new Date();
      content.rejection_reason = reason;
      content.updated_at = new Date();
      return { rows: [content], rowCount: 1 };
    }

    if (text.includes("UPDATE content") && text.includes("status = 'pending'")) {
      const [contentId, teacherId] = params;
      const content = mockDb.content.find((c) => c.id === contentId && c.teacher_id === teacherId && c.status === "uploaded");
      if (!content) return { rows: [], rowCount: 0 };
      content.status = "pending";
      content.updated_at = new Date();
      return { rows: [content], rowCount: 1 };
    }

    if (text.includes("SELECT") && text.includes("FROM content") && text.includes("WHERE id")) {
      const id = params[0];
      const content = mockDb.content.find((c) => c.id === id);
      return { rows: content ? [content] : [], rowCount: content ? 1 : 0 };
    }

    if (text.includes("SELECT") && text.includes("FROM content") && text.includes("WHERE teacher_id")) {
      const filters = [{ teacher_id: params[0] }];
      let idx = 1;

      if (text.includes("status = $")) {
        filters.push({ status: params[idx] });
        idx += 1;
      }

      if (text.includes("subject = $")) {
        filters.push({ subject: params[idx] });
        idx += 1;
      }

      let results = mockDb.content.filter((c) =>
        filters.every((f) => Object.entries(f).every(([k, v]) => c[k] === v))
      );

      results = results.sort((a, b) => b.created_at - a.created_at);
      const limit = params[idx];
      const offset = params[idx + 1];
      results = results.slice(offset, offset + limit);
      return { rows: results, rowCount: results.length };
    }

    if (text.includes("SELECT") && text.includes("FROM content") && text.includes("JOIN users")) {
      let results = mockDb.content.filter((c) => c.status === "pending");
      results = results.map((c) => {
        const teacher = mockDb.users.find((u) => u.id === c.teacher_id);
        return {
          ...c,
          teacher_name: teacher?.name,
          teacher_email: teacher?.email
        };
      });
      results = results.sort((a, b) => a.created_at - b.created_at);
      const limit = params[1];
      const offset = params[2];
      results = results.slice(offset, offset + limit);
      return { rows: results, rowCount: results.length };
    }

    if (text.includes("DELETE FROM content_schedule")) {
      const slotId = params[0];
      delete scheduleCache[slotId];
      return { rows: [], rowCount: 0 };
    }

    if (text.includes("INSERT INTO content_schedule")) {
      const [slotId, contentId, sequenceOrder] = params;
      if (!scheduleCache[slotId]) {
        scheduleCache[slotId] = [];
      }
      const schedule = {
        id: generateUUID(),
        slot_id: slotId,
        content_id: contentId,
        sequence_order: sequenceOrder,
        is_active: true,
        created_at: new Date(),
        updated_at: new Date()
      };
      scheduleCache[slotId].push(schedule);
      return { rows: [schedule], rowCount: 1 };
    }

    if (text.includes("BEGIN")) {
      // No-op for mock
      return { rows: [], rowCount: 0 };
    }

    if (text.includes("COMMIT")) {
      // No-op for mock
      return { rows: [], rowCount: 0 };
    }

    if (text.includes("ROLLBACK")) {
      // No-op for mock
      return { rows: [], rowCount: 0 };
    }

    if (text.includes("SELECT") && text.includes("sch.id, sch.slot_id") && text.includes("content_schedule")) {
      const slotId = params[0];
      const schedules = scheduleCache[slotId] || [];
      return { rows: schedules, rowCount: schedules.length };
    }

    if (text.includes("SELECT COUNT") && text.includes("FROM content_schedule")) {
      const contentId = params[0];
      const count = mockScheduleOps.countActiveSchedulesForContent(contentId);
      return { rows: [{ count }], rowCount: 1 };
    }
    if (text.includes("SELECT") && text.includes("cs.id AS slot_id")) {
      const teacherId = params[0];
      const now = new Date();

      const slots = mockSlotOps.listSlotsByTeacher(teacherId);
      const result = slots.flatMap((cs) => {
        const schedules = scheduleCache[cs.id] || [];
        return schedules
          .filter((sch) => sch.is_active)
          .flatMap((sch) => {
            const content = mockDb.content.find(
              (c) =>
                c.id === sch.content_id &&
                c.status === "approved" &&
                c.start_time <= now &&
                c.end_time >= now
            );
            if (!content) return [];
            return [
              {
                slot_id: cs.id,
                subject: cs.subject,
                slot_rotation_duration_seconds: cs.rotation_duration_seconds,
                sequence_order: sch.sequence_order,
                content_id: content.id,
                title: content.title,
                description: content.description,
                file_path: content.file_path,
                file_mime_type: content.file_mime_type,
                start_time: content.start_time,
                end_time: content.end_time,
                rotation_duration_seconds: content.rotation_duration_seconds,
                teacher_id: content.teacher_id
              }
            ];
          });
      });

      return { rows: result, rowCount: result.length };
    }

    return { rows: [], rowCount: 0 };
  } catch (error) {
    console.error("Mock DB query error:", error.message, "Query:", text);
    throw error;
  }
};

const mockClient = {
  query: mockQuery,
  release: () => {},
  connect: async () => {}
};

module.exports = {
  query: mockQuery,
  getClient: async () => mockClient,
  pool: null,
  isMocked: true
};
