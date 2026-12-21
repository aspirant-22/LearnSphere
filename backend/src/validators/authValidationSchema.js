/**
 * @AUTHOR: Garima Mittal
 * @FILE: authValidationSchema.js
 * @RESPONSIBILITY: Zod validation schemas for user registration and login request payloads.
 * @DEPENDENCIES: zod
 */

const { z } = require("zod");

const registerUserSchema = z.object({
  name: z
    .string({ required_error: "Full name is required." })
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(80, "Full name cannot exceed 80 characters."),
  email: z
    .string({ required_error: "Email address is required." })
    .trim()
    .email("Please enter a valid email address.")
    .toLowerCase(),
  password: z
    .string({ required_error: "Password is required." })
    .min(8, "Password must be at least 8 characters long.")
    .max(128, "Password cannot exceed 128 characters."),
  role: z.enum(["instructor", "student"], {
    errorMap: () => ({ message: "Role must be either instructor or student." }),
  }),
});

const loginUserSchema = z.object({
  email: z
    .string({ required_error: "Email address is required." })
    .trim()
    .email("Please enter a valid email address.")
    .toLowerCase(),
  password: z
    .string({ required_error: "Password is required." })
    .min(1, "Password is required."),
});

module.exports = {
  registerUserSchema,
  loginUserSchema,
};
