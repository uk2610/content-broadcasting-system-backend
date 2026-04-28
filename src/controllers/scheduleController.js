const { body, param } = require("express-validator");
const asyncHandler = require("../utils/asyncHandler");
const { validateRequest } = require("../middlewares/validationMiddleware");
const scheduleService = require("../services/scheduleService");

const upsertSlotValidation = [
  body("subject").trim().notEmpty().withMessage("subject is required"),
  body("rotation_duration_seconds")
    .optional()
    .isInt({ min: 1 })
    .withMessage("rotation_duration_seconds must be a positive integer"),
  validateRequest
];

const updateScheduleValidation = [
  param("slotId").isUUID().withMessage("slotId must be a UUID"),
  body("content_ids").isArray({ min: 1 }).withMessage("content_ids must be a non-empty array"),
  body("content_ids.*").isUUID().withMessage("each content id must be a UUID"),
  validateRequest
];

const listSlots = asyncHandler(async (req, res) => {
  const slots = await scheduleService.listSlots(req.user.id);
  res.status(200).json({ success: true, data: slots });
});

const upsertSlot = asyncHandler(async (req, res) => {
  const slot = await scheduleService.upsertSlot({
    teacherId: req.user.id,
    subject: req.body.subject,
    rotationDurationSeconds: req.body.rotation_duration_seconds
  });

  res.status(200).json({
    success: true,
    message: "Slot created/updated",
    data: slot
  });
});

const updateSchedule = asyncHandler(async (req, res) => {
  const schedule = await scheduleService.updateSlotSchedule({
    teacherId: req.user.id,
    slotId: req.params.slotId,
    contentIds: req.body.content_ids
  });

  res.status(200).json({
    success: true,
    message: "Slot schedule updated",
    data: schedule
  });
});

module.exports = {
  upsertSlotValidation,
  updateScheduleValidation,
  listSlots,
  upsertSlot,
  updateSchedule
};
