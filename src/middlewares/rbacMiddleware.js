const ApiError = require("../utils/apiError");

const authorize = (...allowedRoles) => (req, _res, next) => {
  if (!req.user || !allowedRoles.includes(req.user.role)) {
    return next(new ApiError(403, "Forbidden: insufficient role privileges"));
  }

  return next();
};

module.exports = { authorize };
