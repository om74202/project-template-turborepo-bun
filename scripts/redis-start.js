import { execSync } from "child_process";
const containerName = "saas-redis-cache";
const hostPort = 6379;
const containerPort = 6379;

try {
  console.log("Starting Redis Docker container...");

  const command = [
    "docker run -d",
    `--name ${containerName}`,
    `-p ${hostPort}:${containerPort}`,
    "redis:7-alpine",
  ].join(" ");

  execSync(command, { stdio: "inherit" });

  console.log("\nRedis container started successfully.");
  console.log(`Container name: ${containerName}`);
  console.log(`Redis URL: redis://localhost:${hostPort}`);
} catch (error) {
  console.error("\nFailed to start Redis container.");
  console.error("Possible reasons:");
  console.error("- Docker is not running");
  console.error("- Container name already exists");
  console.error("- Port 3006 is already in use");
  process.exit(1);
}