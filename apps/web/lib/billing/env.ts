export type BillingPlanSlug = "monthly" | "yearly" | "lifetime";
export type ProviderSlug = "stripe" | "razorpay";
export type PaymentEnvironment = "development" | "production";

function getRequiredEnv(name: string, value: string | undefined) {
  if (!value) {
    throw new Error(`${name} is required for billing`);
  }

  return value;
}

function getPositiveInteger(name: string, fallback: number) {
  const raw = process.env[name];

  if (!raw) return fallback;

  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed) || parsed < 0) {
    throw new Error(`${name} must be a positive integer`);
  }

  return parsed;
}

export function getPaymentEnvironment(): PaymentEnvironment {
  return process.env.PAYMENT_ENVIRONMENT === "production"
    ? "production"
    : "development";
}

export function getDefaultProvider(): ProviderSlug {
  return process.env.PAYMENT_PROVIDER_DEFAULT === "razorpay"
    ? "razorpay"
    : "stripe";
}

export function getBaseUrl() {
  return (
    process.env.PAYMENT_APP_BASE_URL ??
    process.env.AUTH_URL ??
    "http://localhost:3000"
  );
}

export function getSuccessUrl() {
  return (
    process.env.PAYMENT_SUCCESS_URL ?? `${getBaseUrl()}/billing/success`
  );
}

export function getCancelUrl() {
  return process.env.PAYMENT_CANCEL_URL ?? `${getBaseUrl()}/billing/cancel`;
}

export function getCurrency() {
  return process.env.PAYMENT_CURRENCY ?? "INR";
}

export function getTrialDays() {
  return getPositiveInteger("PAYMENT_TRIAL_DAYS", 14);
}

export function getAmountForPlan(plan: BillingPlanSlug) {
  if (plan === "monthly") {
    return getPositiveInteger("PAYMENT_MONTHLY_AMOUNT", 999);
  }

  if (plan === "yearly") {
    return getPositiveInteger("PAYMENT_YEARLY_AMOUNT", 9999);
  }

  return getPositiveInteger("PAYMENT_LIFETIME_AMOUNT", 24999);
}

export function getStripeConfig() {
  const isProduction = getPaymentEnvironment() === "production";

  return {
    secretKey: getRequiredEnv(
      isProduction ? "STRIPE_SECRET_KEY_LIVE" : "STRIPE_SECRET_KEY_TEST",
      isProduction
        ? process.env.STRIPE_SECRET_KEY_LIVE
        : process.env.STRIPE_SECRET_KEY_TEST,
    ),
    webhookSecret: getRequiredEnv(
      isProduction
        ? "STRIPE_WEBHOOK_SECRET_LIVE"
        : "STRIPE_WEBHOOK_SECRET_TEST",
      isProduction
        ? process.env.STRIPE_WEBHOOK_SECRET_LIVE
        : process.env.STRIPE_WEBHOOK_SECRET_TEST,
    ),
    priceIds: {
      monthly: getRequiredEnv(
        isProduction
          ? "STRIPE_MONTHLY_PRICE_ID_LIVE"
          : "STRIPE_MONTHLY_PRICE_ID_TEST",
        isProduction
          ? process.env.STRIPE_MONTHLY_PRICE_ID_LIVE
          : process.env.STRIPE_MONTHLY_PRICE_ID_TEST,
      ),
      yearly: getRequiredEnv(
        isProduction
          ? "STRIPE_YEARLY_PRICE_ID_LIVE"
          : "STRIPE_YEARLY_PRICE_ID_TEST",
        isProduction
          ? process.env.STRIPE_YEARLY_PRICE_ID_LIVE
          : process.env.STRIPE_YEARLY_PRICE_ID_TEST,
      ),
      lifetime: getRequiredEnv(
        isProduction
          ? "STRIPE_LIFETIME_PRICE_ID_LIVE"
          : "STRIPE_LIFETIME_PRICE_ID_TEST",
        isProduction
          ? process.env.STRIPE_LIFETIME_PRICE_ID_LIVE
          : process.env.STRIPE_LIFETIME_PRICE_ID_TEST,
      ),
    },
  };
}

export function getRazorpayConfig() {
  const isProduction = getPaymentEnvironment() === "production";

  return {
    keyId: getRequiredEnv(
      isProduction ? "RAZORPAY_KEY_ID_LIVE" : "RAZORPAY_KEY_ID_TEST",
      isProduction
        ? process.env.RAZORPAY_KEY_ID_LIVE
        : process.env.RAZORPAY_KEY_ID_TEST,
    ),
    keySecret: getRequiredEnv(
      isProduction
        ? "RAZORPAY_KEY_SECRET_LIVE"
        : "RAZORPAY_KEY_SECRET_TEST",
      isProduction
        ? process.env.RAZORPAY_KEY_SECRET_LIVE
        : process.env.RAZORPAY_KEY_SECRET_TEST,
    ),
    webhookSecret: getRequiredEnv(
      isProduction
        ? "RAZORPAY_WEBHOOK_SECRET_LIVE"
        : "RAZORPAY_WEBHOOK_SECRET_TEST",
      isProduction
        ? process.env.RAZORPAY_WEBHOOK_SECRET_LIVE
        : process.env.RAZORPAY_WEBHOOK_SECRET_TEST,
    ),
    monthlyPlanId: getRequiredEnv(
      isProduction
        ? "RAZORPAY_MONTHLY_PLAN_ID_LIVE"
        : "RAZORPAY_MONTHLY_PLAN_ID_TEST",
      isProduction
        ? process.env.RAZORPAY_MONTHLY_PLAN_ID_LIVE
        : process.env.RAZORPAY_MONTHLY_PLAN_ID_TEST,
    ),
    yearlyPlanId: getRequiredEnv(
      isProduction
        ? "RAZORPAY_YEARLY_PLAN_ID_LIVE"
        : "RAZORPAY_YEARLY_PLAN_ID_TEST",
      isProduction
        ? process.env.RAZORPAY_YEARLY_PLAN_ID_LIVE
        : process.env.RAZORPAY_YEARLY_PLAN_ID_TEST,
    ),
    monthlyTotalCount: getPositiveInteger("RAZORPAY_MONTHLY_TOTAL_COUNT", 120),
    yearlyTotalCount: getPositiveInteger("RAZORPAY_YEARLY_TOTAL_COUNT", 10),
  };
}
