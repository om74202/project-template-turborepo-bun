import fs from "node:fs";
import path from "node:path";
import argon2 from "argon2";
import {
  BillingPlan,
  BillingStatus,
  LastLogin,
  PaymentProvider,
  prisma,
} from "../packages/db/index.ts";

loadEnvFile(path.resolve(process.cwd(), "packages/db/.env"));
loadEnvFile(path.resolve(process.cwd(), "apps/web/.env.local"));

const DEMO_EMAIL = process.env.SEED_DEMO_EMAIL ?? "demo@example.com";
const DEMO_PHONE = process.env.SEED_DEMO_PHONE ?? "+919876543210";
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD ?? "DemoPass@123";
const DEMO_NAME = process.env.SEED_DEMO_NAME ?? "Demo User";

function loadEnvFile(filePath: string) {
  if (!fs.existsSync(filePath)) return;

  const contents = fs.readFileSync(filePath, "utf8");

  for (const line of contents.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const separatorIndex = trimmed.indexOf("=");
    if (separatorIndex === -1) continue;

    const key = trimmed.slice(0, separatorIndex).trim();
    let value = trimmed.slice(separatorIndex + 1).trim();

    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }

    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

async function main() {
  const passwordHash = await argon2.hash(DEMO_PASSWORD);

  const user = await prisma.user.upsert({
    where: { email: DEMO_EMAIL },
    update: {
      name: DEMO_NAME,
      phoneNumber: DEMO_PHONE,
      password: passwordHash,
      emailVerified: new Date(),
      phoneVerified: new Date(),
      lastLogin: LastLogin.EMAIL,
    },
    create: {
      name: DEMO_NAME,
      email: DEMO_EMAIL,
      phoneNumber: DEMO_PHONE,
      password: passwordHash,
      emailVerified: new Date(),
      phoneVerified: new Date(),
      lastLogin: LastLogin.EMAIL,
    },
  });

  await prisma.billingProfile.upsert({
    where: { userId: user.id },
    update: {
      provider: PaymentProvider.STRIPE,
      status: BillingStatus.TRIALING,
      currentPlan: BillingPlan.MONTHLY,
      trialUsed: false,
      trialStartedAt: new Date(),
      trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    },
    create: {
      userId: user.id,
      provider: PaymentProvider.STRIPE,
      status: BillingStatus.TRIALING,
      currentPlan: BillingPlan.MONTHLY,
      trialUsed: false,
      trialStartedAt: new Date(),
      trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    },
  });

  console.log("Seed complete.");
  console.log(`Email: ${DEMO_EMAIL}`);
  console.log(`Phone: ${DEMO_PHONE}`);
  console.log(`Password: ${DEMO_PASSWORD}`);
}

main()
  .catch((error) => {
    console.error("Seed failed.");
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
