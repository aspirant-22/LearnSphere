/**
 * @AUTHOR: Garima Mittal
 * @FILE: databaseConnection.js
 * @RESPONSIBILITY: Manages the MongoDB connection lifecycle via Mongoose for LearnSphere.
 * @DEPENDENCIES: mongoose, environmentConfig
 */

const mongoose = require("mongoose");
const { environmentConfig } = require("./environmentConfig");

async function connectToDatabase() {
  try {
    mongoose.set("strictQuery", true);
    const connectionInstance = await mongoose.connect(environmentConfig.mongoDbUri, {
      autoIndex: true,
    });
    console.log(
      `[LearnSphere DB] Connected to MongoDB host: ${connectionInstance.connection.host}`
    );
    return connectionInstance;
  } catch (databaseError) {
    console.error("[LearnSphere DB] Connection failed:", databaseError.message);
    throw databaseError;
  }
}

async function disconnectFromDatabase() {
  await mongoose.connection.close();
}

module.exports = {
  connectToDatabase,
  disconnectFromDatabase,
};
