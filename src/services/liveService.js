const crypto = require("crypto");
const contentModel = require("../models/contentModel");
const redis = require("../config/redis");

const groupBySubject = (rows) => {
  const grouped = new Map();

  for (const row of rows) {
    if (!grouped.has(row.subject)) {
      grouped.set(row.subject, {
        slotId: row.slot_id,
        subject: row.subject,
        defaultRotationSeconds: row.slot_rotation_duration_seconds,
        items: []
      });
    }

    grouped.get(row.subject).items.push(row);
  }

  return [...grouped.values()];
};

const pickRotatedItem = (items, nowEpochSeconds, defaultRotationSeconds) => {
  if (!items.length) {
    return null;
  }

  const normalized = items.map((item) => ({
    ...item,
    effectiveRotationSeconds:
      item.rotation_duration_seconds || defaultRotationSeconds || 300
  }));

  const cycleSeconds = normalized.reduce((sum, item) => sum + item.effectiveRotationSeconds, 0);
  if (cycleSeconds <= 0) {
    return normalized[0];
  }

  const offset = nowEpochSeconds % cycleSeconds;
  let cumulative = 0;

  for (const item of normalized) {
    cumulative += item.effectiveRotationSeconds;
    if (offset < cumulative) {
      return item;
    }
  }

  return normalized[0];
};

const normalizePayload = (teacherId, chosenBySubject) => ({
  teacherId,
  generatedAt: new Date().toISOString(),
  subjects: chosenBySubject.map((entry) => ({
    subject: entry.subject,
    slotId: entry.slotId,
    activeContent: {
      id: entry.active.content_id,
      title: entry.active.title,
      description: entry.active.description,
      filePath: entry.active.file_path,
      fileMimeType: entry.active.file_mime_type,
      startTime: entry.active.start_time,
      endTime: entry.active.end_time,
      rotationDurationSeconds: entry.active.effectiveRotationSeconds
    }
  }))
});

const getCacheKey = (teacherId) => {
  const hash = crypto.createHash("sha1").update(String(teacherId)).digest("hex");
  return `live_content:${hash}`;
};

const getLiveContentByTeacher = async (teacherId) => {
  const cacheKey = getCacheKey(teacherId);

  if (redis) {
    const cached = await redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
  }

  const rows = await contentModel.getApprovedScheduledByTeacher(teacherId);
  if (!rows.length) {
    const emptyPayload = {
      teacherId,
      generatedAt: new Date().toISOString(),
      subjects: [],
      message: "No content available"
    };

    if (redis) {
      await redis.set(cacheKey, JSON.stringify(emptyPayload), "EX", 15);
    }

    return emptyPayload;
  }

  const bySubject = groupBySubject(rows);
  const nowEpochSeconds = Math.floor(Date.now() / 1000);

  const chosenBySubject = bySubject
    .map((subjectGroup) => {
      const active = pickRotatedItem(
        subjectGroup.items,
        nowEpochSeconds,
        subjectGroup.defaultRotationSeconds
      );

      if (!active) {
        return null;
      }

      return {
        subject: subjectGroup.subject,
        slotId: subjectGroup.slotId,
        active
      };
    })
    .filter(Boolean);

  if (!chosenBySubject.length) {
    return {
      teacherId,
      generatedAt: new Date().toISOString(),
      subjects: [],
      message: "No content available"
    };
  }

  const payload = normalizePayload(teacherId, chosenBySubject);

  if (redis) {
    await redis.set(cacheKey, JSON.stringify(payload), "EX", 15);
  }

  return payload;
};

module.exports = {
  getLiveContentByTeacher,
  pickRotatedItem
};
