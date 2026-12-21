/**
 * @AUTHOR: Garima Mittal
 * @FILE: authController.js
 * @RESPONSIBILITY: Handles user registration, login, logout, and authenticated session verification for LearnSphere.
 * @DEPENDENCIES: User, jwtTokenService, authValidationSchema, apiError, asyncHandler
 */

const User = require("../models/userModel");
const { generateAccessToken } = require("../utils/jwtTokenService");
const {
  registerUserSchema,
  loginUserSchema,
} = require("../validators/authValidationSchema");
const ApiError = require("../utils/apiError");
const wrapAsyncController = require("../utils/asyncHandler");

const registerUser = wrapAsyncController(async (request, response) => {
  const validatedPayload = registerUserSchema.parse(request.body);

  const existingUserAccount = await User.findOne({ email: validatedPayload.email });
  if (existingUserAccount) {
    throw new ApiError(
      409,
      "An account with this email address already exists.",
      "EMAIL_ALREADY_REGISTERED"
    );
  }

  const createdUser = await User.create({
    name: validatedPayload.name,
    email: validatedPayload.email,
    password: validatedPayload.password,
    role: validatedPayload.role,
  });

  // Record initial creator as updatedBy to satisfy audit trail expectations.
  createdUser.updatedBy = createdUser._id;
  await createdUser.save();

  const accessToken = generateAccessToken(createdUser);

  return response.status(201).json({
    success: true,
    message: "Account created successfully.",
    token: accessToken,
    user: createdUser.toJSON(),
  });
});

const loginUser = wrapAsyncController(async (request, response) => {
  const validatedPayload = loginUserSchema.parse(request.body);

  // Explicitly select password because User schema hides it by default.
  const matchedUser = await User.findOne({ email: validatedPayload.email }).select("+password");
  if (!matchedUser) {
    throw new ApiError(401, "Invalid email or password.", "INVALID_CREDENTIALS");
  }

  const isPasswordValid = await matchedUser.comparePlainPassword(validatedPayload.password);
  if (!isPasswordValid) {
    throw new ApiError(401, "Invalid email or password.", "INVALID_CREDENTIALS");
  }

  const accessToken = generateAccessToken(matchedUser);

  return response.status(200).json({
    success: true,
    message: "Signed in successfully.",
    token: accessToken,
    user: matchedUser.toJSON(),
  });
});

const logoutUser = wrapAsyncController(async (_request, response) => {
  return response.status(200).json({
    success: true,
    message: "Signed out successfully. Please clear your client session token.",
  });
});

const getAuthenticatedUserProfile = wrapAsyncController(async (request, response) => {
  return response.status(200).json({
    success: true,
    user: request.user.toJSON(),
  });
});

module.exports = {
  registerUser,
  loginUser,
  logoutUser,
  getAuthenticatedUserProfile,
};
