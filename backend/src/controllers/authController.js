const authService = require('../services/authService');
const { asyncHandler } = require('../middleware/validate');

const register = asyncHandler(async (req, res) => {
  const result = await authService.registerCandidate(req.body);
  res.status(201).json({
    success: true,
    data: result
  });
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.loginUser(req.body);
  res.status(200).json({
    success: true,
    data: result
  });
});

const me = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      user: authService.sanitizeUser(req.user)
    }
  });
});

module.exports = {
  register,
  login,
  me
};
