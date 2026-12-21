/**
 * @AUTHOR: Garima Mittal
 * @FILE: userModel.js
 * @RESPONSIBILITY: Defines the LearnSphere User Mongoose model with password hashing and safe JSON serialization.
 * @DEPENDENCIES: mongoose, bcryptjs, auditPlugin
 */

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const auditPlugin = require("./plugins/auditPlugin");

const BCRYPT_SALT_ROUNDS = 10;

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, "Full name is required."],
    trim: true,
    minlength: [2, "Full name must be at least 2 characters long."],
    maxlength: [80, "Full name cannot exceed 80 characters."],
  },
  email: {
    type: String,
    required: [true, "Email address is required."],
    unique: true,
    lowercase: true,
    trim: true,
  },
  password: {
    type: String,
    required: [true, "Password is required."],
    minlength: [8, "Password must be at least 8 characters long."],
    // Exclude password hash from default queries so it is never leaked accidentally.
    select: false,
  },
  role: {
    type: String,
    enum: {
      values: ["instructor", "student"],
      message: "Role must be either instructor or student.",
    },
    required: [true, "User role is required."],
  },
});

userSchema.plugin(auditPlugin);

userSchema.pre("save", async function hashPasswordBeforeSave(next) {
  if (!this.isModified("password")) {
    return next();
  }
  this.password = await bcrypt.hash(this.password, BCRYPT_SALT_ROUNDS);
  return next();
});

userSchema.methods.comparePlainPassword = async function comparePlainPassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Strip sensitive internals whenever a user document is serialized to JSON.
userSchema.set("toJSON", {
  transform: (_document, returnedObject) => {
    delete returnedObject.password;
    delete returnedObject.__v;
    return returnedObject;
  },
});

const User = mongoose.model("User", userSchema);

module.exports = User;
