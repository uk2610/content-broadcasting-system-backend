const slotModel = require("../models/slotModel");
const contentModel = require("../models/contentModel");
const scheduleModel = require("../models/scheduleModel");
const { validateSubject } = require("./contentService");
const ApiError = require("../utils/apiError");

const upsertSlot = async ({ teacherId, subject, rotationDurationSeconds }) => {
  validateSubject(subject);

  const duration = Number.parseInt(rotationDurationSeconds || "300", 10);
  if (Number.isNaN(duration) || duration <= 0) {
    throw new ApiError(400, "rotation_duration_seconds must be a positive integer");
  }

  return slotModel.createSlot({
    teacherId,
    subject,
    rotationDurationSeconds: duration
  });
};

const listSlots = async (teacherId) => slotModel.listSlotsByTeacher(teacherId);

const updateSlotSchedule = async ({ teacherId, slotId, contentIds }) => {
  const slot = await slotModel.findSlotById(slotId);
  if (!slot || slot.teacher_id !== teacherId) {
    throw new ApiError(404, "Slot not found for teacher");
  }

  if (!Array.isArray(contentIds) || contentIds.length === 0) {
    throw new ApiError(400, "content_ids must be a non-empty array");
  }

  for (const contentId of contentIds) {
    const content = await contentModel.findById(contentId);
    if (!content) {
      throw new ApiError(404, `Content not found: ${contentId}`);
    }

    if (content.teacher_id !== teacherId) {
      throw new ApiError(403, `Content does not belong to this teacher: ${contentId}`);
    }

    if (content.subject !== slot.subject) {
      throw new ApiError(400, `Subject mismatch for content ${contentId}`);
    }

    if (content.status !== "approved") {
      throw new ApiError(400, `Only approved content can be scheduled: ${contentId}`);
    }
  }

  await scheduleModel.replaceSlotSchedule({ slotId, contentIds });
  return scheduleModel.listScheduleForSlot(slotId);
};

module.exports = {
  upsertSlot,
  listSlots,
  updateSlotSchedule
};
