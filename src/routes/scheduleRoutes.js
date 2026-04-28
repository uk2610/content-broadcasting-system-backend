const express = require("express");
const scheduleController = require("../controllers/scheduleController");
const { authenticate } = require("../middlewares/authMiddleware");
const { authorize } = require("../middlewares/rbacMiddleware");

const router = express.Router();

router.use(authenticate, authorize("teacher"));

router.get("/slots", scheduleController.listSlots);
router.post("/slots", scheduleController.upsertSlotValidation, scheduleController.upsertSlot);
router.post(
  "/slots/:slotId/schedule",
  scheduleController.updateScheduleValidation,
  scheduleController.updateSchedule
);

module.exports = router;
