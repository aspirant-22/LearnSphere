/**
 * @AUTHOR: Garima Mittal
 * @FILE: server.js
 * @RESPONSIBILITY: Boots the LearnSphere HTTP server after validating config and establishing the MongoDB connection.
 * @DEPENDENCIES: app, environmentConfig, databaseConnection
 */

const app = require("./src/app");
const {
  environmentConfig,
  validateRequiredEnvironmentVariables,
} = require("./src/config/environmentConfig");
const {
  connectToDatabase,
  disconnectFromDatabase,
} = require("./src/config/databaseConnection");

async function startLearnSphereServer() {
  validateRequiredEnvironmentVariables();
  await connectToDatabase();

  const httpServer = app.listen(environmentConfig.serverPort, () => {
    console.log(
      `[LearnSphere Server] Listening on http://localhost:${environmentConfig.serverPort} (${environmentConfig.nodeEnvironment})`
    );
  });

  const handleGracefulShutdown = async (signalName) => {
    console.log(`[LearnSphere Server] Received ${signalName}. Shutting down gracefully...`);
    httpServer.close(async () => {
      await disconnectFromDatabase();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => handleGracefulShutdown("SIGINT"));
  process.on("SIGTERM", () => handleGracefulShutdown("SIGTERM"));
}

startLearnSphereServer().catch((startupError) => {
  console.error("[LearnSphere Server] Fatal startup error:", startupError.message);
  process.exit(1);
});
