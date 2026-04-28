const { body, param, query } = require("express-validator");
const asyncHandler = require("../utils/asyncHandler");
const { validateRequest } = require("../middlewares/validationMiddleware");
const { getPagination } = require("../utils/pagination");
const contentService = require("../services/contentService");
const liveService = require("../services/liveService");

const uploadValidation = [
  body("title").trim().notEmpty().withMessage("title is required"),
  body("subject").trim().notEmpty().withMessage("subject is required"),
  body("start_time").notEmpty().withMessage("start_time is required"),
  body("end_time").notEmpty().withMessage("end_time is required"),
  validateRequest
];

const submitValidation = [
  param("contentId").isUUID().withMessage("contentId must be a UUID"),
  validateRequest
];

const reviewActionValidation = [
  param("contentId").isUUID().withMessage("contentId must be a UUID"),
  validateRequest
];

const rejectValidation = [
  param("contentId").isUUID().withMessage("contentId must be a UUID"),
  body("reason").trim().notEmpty().withMessage("reason is required"),
  validateRequest
];

const listMineValidation = [
  query("status").optional().isIn(["uploaded", "pending", "approved", "rejected"]),
  query("subject").optional().isString(),
  query("page").optional().isInt({ min: 1 }),
  query("limit").optional().isInt({ min: 1, max: 100 }),
  validateRequest
];

const listReviewValidation = [
  query("status").optional().isIn(["pending", "approved", "rejected"]),
  query("page").optional().isInt({ min: 1 }),
  query("limit").optional().isInt({ min: 1, max: 100 }),
  validateRequest
];

const liveValidation = [
  param("teacherId").isUUID().withMessage("teacherId must be a UUID"),
  validateRequest
];

const upload = asyncHandler(async (req, res) => {
  const content = await contentService.uploadContent({
    teacherId: req.user.id,
    body: req.body,
    file: req.file
  });

  res.status(201).json({
    success: true,
    message: "Content uploaded in uploaded state",
    data: content
  });
});

const submitForReview = asyncHandler(async (req, res) => {
  const content = await contentService.submitForReview({
    contentId: req.params.contentId,
    teacherId: req.user.id
  });

  res.status(200).json({
    success: true,
    message: "Content moved to pending review",
    data: content
  });
});

const approve = asyncHandler(async (req, res) => {
  const content = await contentService.approveContent({
    contentId: req.params.contentId,
    principalId: req.user.id
  });

  res.status(200).json({
    success: true,
    message: "Content approved",
    data: content
  });
});

const reject = asyncHandler(async (req, res) => {
  const content = await contentService.rejectContent({
    contentId: req.params.contentId,
    principalId: req.user.id,
    reason: req.body.reason
  });

  res.status(200).json({
    success: true,
    message: "Content rejected",
    data: content
  });
});

const listMine = asyncHandler(async (req, res) => {
  const { page, limit, offset } = getPagination(req.query);
  const data = await contentService.listMine({
    teacherId: req.user.id,
    status: req.query.status,
    subject: req.query.subject,
    limit,
    offset
  });

  res.status(200).json({
    success: true,
    page,
    limit,
    data
  });
});

const listReviewQueue = asyncHandler(async (req, res) => {
  const { page, limit, offset } = getPagination(req.query);
  const data = await contentService.listReviewQueue({
    status: req.query.status || "pending",
    limit,
    offset
  });

  res.status(200).json({
    success: true,
    page,
    limit,
    data
  });
});

const live = asyncHandler(async (req, res) => {
  const payload = await liveService.getLiveContentByTeacher(req.params.teacherId);
  res.status(200).json({
    success: true,
    data: payload
  });
});

module.exports = {
  uploadValidation,
  submitValidation,
  reviewActionValidation,
  rejectValidation,
  listMineValidation,
  listReviewValidation,
  liveValidation,
  upload,
  submitForReview,
  approve,
  reject,
  listMine,
  listReviewQueue,
  live
};
