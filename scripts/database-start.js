// start-postgres.js
import { execSync } from "node:child_process";

const containerName = "saas-postgres-db"; // change this every time if needed
const dbName = "app_db";
const dbUser = "app_admin";
const dbPassword = "AppAdmin@2026Strong";

const hostPort = 3005;
const containerPort = 5432;

try {
  console.log("Starting PostgreSQL Docker container...");

  const command = [
    "docker run -d",
    `--name ${containerName}`,
    `-e POSTGRES_DB=${dbName}`,
    `-e POSTGRES_USER=${dbUser}`,
    `-e POSTGRES_PASSWORD=${dbPassword}`,
    `-p ${hostPort}:${containerPort}`,
    "postgres:16",
  ].join(" ");

  execSync(command, { stdio: "inherit" });

  console.log("\nPostgreSQL container started successfully.");
  console.log(`Container name: ${containerName}`);
  console.log(`Database: ${dbName}`);
  console.log(`Username: ${dbUser}`);
  console.log(`Password: ${dbPassword}`);
  console.log(`Host port: ${hostPort}`);
  console.log(`Container port: ${containerPort}`);

  console.log("\nDATABASE_URL:");
  console.log(
    `postgresql://${dbUser}:${dbPassword}@localhost:${hostPort}/${dbName}?schema=public`,
  );
} catch (error) {
  console.error("\nFailed to start PostgreSQL container.");
  console.error("Possible reasons:");
  console.error("- Docker is not running");
  console.error("- Container name already exists");
  console.error("- Port 3005 is already in use");
  process.exit(1);
}
