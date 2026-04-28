const express = require("express");
const authController = require("../controllers/authController");

const router = express.Router();

router.post("/register", authController.registerValidation, authController.register);
router.post("/login", authController.loginValidation, authController.login);

module.exports = router;
