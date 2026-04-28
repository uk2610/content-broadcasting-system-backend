const express = require("express");
const contentController = require("../controllers/contentController");
const { authenticate } = require("../middlewares/authMiddleware");
const { authorize } = require("../middlewares/rbacMiddleware");
const { upload } = require("../middlewares/uploadMiddleware");
const { liveContentLimiter } = require("../middlewares/rateLimiter");

const router = express.Router();

router.get(
  "/live/:teacherId",
  liveContentLimiter,
  contentController.liveValidation,
  contentController.live
);

router.post(
  "/upload",
  authenticate,
  authorize("teacher"),
  upload.single("file"),
  contentController.uploadValidation,
  contentController.upload
);

router.post(
  "/:contentId/submit",
  authenticate,
  authorize("teacher"),
  contentController.submitValidation,
  contentController.submitForReview
);

router.get(
  "/mine",
  authenticate,
  authorize("teacher"),
  contentController.listMineValidation,
  contentController.listMine
);

router.get(
  "/review-queue",
  authenticate,
  authorize("principal"),
  contentController.listReviewValidation,
  contentController.listReviewQueue
);

router.post(
  "/:contentId/approve",
  authenticate,
  authorize("principal"),
  contentController.reviewActionValidation,
  contentController.approve
);

router.post(
  "/:contentId/reject",
  authenticate,
  authorize("principal"),
  contentController.rejectValidation,
  contentController.reject
);

module.exports = router;
