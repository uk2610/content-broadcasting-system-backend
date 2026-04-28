const path = require("path");
const contentModel = require("../models/contentModel");
const scheduleModel = require("../models/scheduleModel");
const ApiError = require("../utils/apiError");

const allowedSubjects = ["math", "science", "english", "history", "general"];

const validateSubject = (subject) => {
  if (!allowedSubjects.includes(subject)) {
    throw new ApiError(400, `Invalid subject. Allowed subjects: ${allowedSubjects.join(", ")}`);
  }
};

const uploadContent = async ({ teacherId, body, file }) => {
  validateSubject(body.subject);

  if (!file) {
    throw new ApiError(400, "File is required");
  }

  const startTime = new Date(body.start_time);
  const endTime = new Date(body.end_time);

  if (Number.isNaN(startTime.valueOf()) || Number.isNaN(endTime.valueOf())) {
    throw new ApiError(400, "Invalid start_time or end_time format");
  }

  if (endTime <= startTime) {
    throw new ApiError(400, "end_time must be greater than start_time");
  }

  const rotationDurationSeconds = body.rotation_duration
    ? Number.parseInt(body.rotation_duration, 10)
    : null;

  if (rotationDurationSeconds !== null && (Number.isNaN(rotationDurationSeconds) || rotationDurationSeconds <= 0)) {
    throw new ApiError(400, "rotation_duration must be a positive integer if provided");
  }

  const payload = {
    teacherId,
    title: body.title,
    subject: body.subject,
    description: body.description || null,
    filePath: path.posix.join("uploads", file.filename),
    fileMimeType: file.mimetype,
    fileSize: file.size,
    startTime,
    endTime,
    rotationDurationSeconds
  };

  return contentModel.createContent(payload);
};

const submitForReview = async ({ contentId, teacherId }) => {
  const updated = await contentModel.moveToPending({ contentId, teacherId });
  if (!updated) {
    throw new ApiError(400, "Content not found or cannot be moved to pending from current status");
  }
  return updated;
};

const approveContent = async ({ contentId, principalId }) => {
  const updated = await contentModel.approveContent({ contentId, principalId });
  if (!updated) {
    throw new ApiError(400, "Content not found or not in pending state");
  }
  return updated;
};

const rejectContent = async ({ contentId, principalId, reason }) => {
  if (!reason || !reason.trim()) {
    throw new ApiError(400, "Rejection reason is required");
  }

  const updated = await contentModel.rejectContent({
    contentId,
    principalId,
    reason: reason.trim()
  });

  if (!updated) {
    throw new ApiError(400, "Content not found or not in pending state");
  }

  return updated;
};

const listMine = async ({ teacherId, status, subject, limit, offset }) => {
  if (subject) {
    validateSubject(subject);
  }

  return contentModel.listByTeacher({ teacherId, status, subject, limit, offset });
};

const listReviewQueue = async ({ status, limit, offset }) => {
  return contentModel.listForReview({ status, limit, offset });
};

const checkApprovedButNotScheduled = async (contentId) => {
  const content = await contentModel.findById(contentId);
  if (!content || content.status !== "approved") {
    return false;
  }

  const scheduledCount = await scheduleModel.countActiveSchedulesByContentId(contentId);
  return scheduledCount === 0;
};

module.exports = {
  allowedSubjects,
  validateSubject,
  uploadContent,
  submitForReview,
  approveContent,
  rejectContent,
  listMine,
  listReviewQueue,
  checkApprovedButNotScheduled
};
