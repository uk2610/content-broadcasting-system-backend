const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const userModel = require("../models/userModel");
const env = require("../config/env");
const ApiError = require("../utils/apiError");

const allowedRoles = ["teacher", "principal"];

const register = async ({ name, email, password, role }) => {
  if (!allowedRoles.includes(role)) {
    throw new ApiError(400, "Invalid role provided");
  }

  const existing = await userModel.findByEmail(email);
  if (existing) {
    throw new ApiError(409, "Email already registered");
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await userModel.createUser({ name, email, passwordHash, role });
  return user;
};

const login = async ({ email, password }) => {
  const user = await userModel.findByEmail(email);
  if (!user) {
    throw new ApiError(401, "Invalid email or password");
  }

  const passwordOk = await bcrypt.compare(password, user.password_hash);
  if (!passwordOk) {
    throw new ApiError(401, "Invalid email or password");
  }

  const token = jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );

  return {
    token,
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name
    }
  };
};

module.exports = {
  register,
  login
};
