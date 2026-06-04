import crypto from "node:crypto";
import {
  BillingPlan,
  BillingStatus,
  PaymentKind,
  PaymentProvider,
  PaymentStatus,
  prisma,
  type BillingProfile,
  type User,
} from "@repo/db";
import type Stripe from "stripe";
import type {
  BillingPlanType,
  PaymentProviderType,
} from "@repo/zod";
import {
  getAmountForPlan,
  getBaseUrl,
  getCancelUrl,
  getCurrency,
  getDefaultProvider,
  getRazorpayConfig,
  getSuccessUrl,
  getTrialDays,
  getStripeConfig,
  type BillingPlanSlug,
  type ProviderSlug,
} from "./env";
import { getRazorpayClient, getStripeClient } from "./providers";

type RazorpayPaymentLink = {
  id: string;
  short_url: string;
  [key: string]: unknown;
};

type RazorpaySubscription = {
  id: string;
  short_url: string;
  status?: string;
  current_start?: number;
  current_end?: number;
  [key: string]: unknown;
};

type RazorpayClient = {
  paymentLink: {
    create(input: Record<string, unknown>): Promise<RazorpayPaymentLink>;
  };
  subscriptions: {
    create(input: Record<string, unknown>): Promise<RazorpaySubscription>;
    cancel(
      subscriptionId: string,
      input: { cancel_at_cycle_end: 1 },
    ): Promise<unknown>;
  };
};

type RazorpayWebhookEntity = Record<string, unknown> & {
  id?: string;
  status?: string;
  current_start?: number;
  current_end?: number;
};

type RazorpayWebhookEvent = {
  event: string;
  payload: Record<string, { entity: RazorpayWebhookEntity }>;
};

const PLAN_TO_ENUM: Record<BillingPlanSlug, BillingPlan> = {
  monthly: BillingPlan.MONTHLY,
  yearly: BillingPlan.YEARLY,
  lifetime: BillingPlan.LIFETIME,
};

const PROVIDER_TO_ENUM: Record<ProviderSlug, PaymentProvider> = {
  stripe: PaymentProvider.STRIPE,
  razorpay: PaymentProvider.RAZORPAY,
};

function toSlugPlan(plan: BillingPlanType): BillingPlanSlug {
  return plan;
}

function toSlugProvider(provider?: PaymentProviderType): ProviderSlug {
  return provider ?? getDefaultProvider();
}

function unixToDate(value?: number | null) {
  return value ? new Date(value * 1000) : null;
}

function nowPlusDays(days: number) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

function toJsonValue<T>(value: T) {
  return JSON.parse(JSON.stringify(value));
}

function isTrialActive(profile: BillingProfile) {
  return Boolean(
    profile.status === BillingStatus.TRIALING &&
      profile.trialEndsAt &&
      profile.trialEndsAt.getTime() > Date.now(),
  );
}

async function ensureBillingProfile(userId: string, provider: ProviderSlug) {
  const existing = await prisma.billingProfile.findUnique({
    where: { userId },
  });

  if (existing) {
    if (
      existing.status === BillingStatus.TRIALING &&
      existing.trialEndsAt &&
      existing.trialEndsAt.getTime() <= Date.now()
    ) {
      return prisma.billingProfile.update({
        where: { userId },
        data: {
          provider: PROVIDER_TO_ENUM[provider],
          status: BillingStatus.EXPIRED,
          trialUsed: true,
        },
      });
    }

    if (existing.provider !== PROVIDER_TO_ENUM[provider]) {
      return prisma.billingProfile.update({
        where: { userId },
        data: { provider: PROVIDER_TO_ENUM[provider] },
      });
    }

    return existing;
  }

  const trialDays = getTrialDays();

  return prisma.billingProfile.create({
    data: {
      userId,
      provider: PROVIDER_TO_ENUM[provider],
      status: trialDays > 0 ? BillingStatus.TRIALING : BillingStatus.PENDING,
      trialStartedAt: trialDays > 0 ? new Date() : null,
      trialEndsAt: trialDays > 0 ? nowPlusDays(trialDays) : null,
      trialUsed: trialDays === 0,
    },
  });
}

async function ensureStripeCustomer(user: User, profile: BillingProfile) {
  if (profile.customerId) {
    return profile.customerId;
  }

  const stripe = getStripeClient();
  const customer = await stripe.customers.create({
    email: user.email ?? undefined,
    name: user.name ?? undefined,
    metadata: {
      userId: user.id,
      phoneNumber: user.phoneNumber ?? "",
    },
  });

  await prisma.billingProfile.update({
    where: { id: profile.id },
    data: {
      customerId: customer.id,
      provider: PaymentProvider.STRIPE,
    },
  });

  return customer.id;
}

function getStripePriceId(plan: BillingPlanSlug) {
  const config = getStripeConfig();
  return config.priceIds[plan];
}

function getRazorpayPlanId(plan: Exclude<BillingPlanSlug, "lifetime">) {
  const config = getRazorpayConfig();
  return plan === "monthly" ? config.monthlyPlanId : config.yearlyPlanId;
}

function getRazorpayTotalCount(plan: Exclude<BillingPlanSlug, "lifetime">) {
  const config = getRazorpayConfig();
  return plan === "monthly" ? config.monthlyTotalCount : config.yearlyTotalCount;
}

function getPlanFromStripePriceId(priceId: string | undefined | null) {
  const config = getStripeConfig();

  if (priceId === config.priceIds.monthly) return BillingPlan.MONTHLY;
  if (priceId === config.priceIds.yearly) return BillingPlan.YEARLY;
  if (priceId === config.priceIds.lifetime) return BillingPlan.LIFETIME;

  return null;
}

function mapStripeSubscriptionStatus(status: Stripe.Subscription.Status) {
  if (status === "active" || status === "trialing") {
    return BillingStatus.ACTIVE;
  }

  if (status === "past_due" || status === "unpaid") {
    return BillingStatus.PAST_DUE;
  }

  if (status === "canceled") {
    return BillingStatus.CANCELED;
  }

  return BillingStatus.PENDING;
}

function mapRazorpaySubscriptionStatus(status: string | undefined) {
  if (!status) return BillingStatus.PENDING;
  if (["active", "authenticated"].includes(status)) return BillingStatus.ACTIVE;
  if (["cancelled", "completed", "halted"].includes(status)) {
    return BillingStatus.CANCELED;
  }
  if (status === "pending") return BillingStatus.PENDING;
  return BillingStatus.PAST_DUE;
}

async function createStripeCheckout(user: User, plan: BillingPlanSlug, profile: BillingProfile) {
  const stripe = getStripeClient();
  const customerId = await ensureStripeCustomer(user, profile);
  const amount = getAmountForPlan(plan);
  const currency = getCurrency();
  const mode = plan === "lifetime" ? "payment" : "subscription";

  const session = await stripe.checkout.sessions.create({
    customer: customerId,
    mode,
    line_items: [{
      price: getStripePriceId(plan),
      quantity: 1,
    }],
    success_url: `${getSuccessUrl()}?provider=stripe&plan=${plan}`,
    cancel_url: `${getCancelUrl()}?provider=stripe&plan=${plan}`,
    allow_promotion_codes: true,
    metadata: {
      userId: user.id,
      plan,
      provider: "stripe",
    },
  });

  await prisma.paymentRecord.upsert({
    where: { externalOrderId: session.id },
    create: {
      userId: user.id,
      billingProfileId: profile.id,
      provider: PaymentProvider.STRIPE,
      kind: plan === "lifetime" ? PaymentKind.ONE_TIME : PaymentKind.SUBSCRIPTION,
      plan: PLAN_TO_ENUM[plan],
      status: PaymentStatus.PENDING,
      amount,
      currency,
      externalOrderId: session.id,
      metadata: {
        checkoutMode: mode,
        checkoutUrl: session.url,
      },
    },
    update: {
      metadata: {
        checkoutMode: mode,
        checkoutUrl: session.url,
      },
    },
  });

  return {
    provider: "stripe" as const,
    checkoutUrl: session.url,
    referenceId: session.id,
  };
}

async function createRazorpayCheckout(user: User, plan: BillingPlanSlug, profile: BillingProfile) {
  const razorpay = getRazorpayClient() as unknown as RazorpayClient;
  const amount = getAmountForPlan(plan);
  const currency = getCurrency();

  await prisma.billingProfile.update({
    where: { id: profile.id },
    data: {
      provider: PaymentProvider.RAZORPAY,
    },
  });

  if (plan === "lifetime") {
    const paymentLink = await razorpay.paymentLink.create({
      amount: amount * 100,
      currency,
      description: "Lifetime plan purchase",
      callback_url: `${getSuccessUrl()}?provider=razorpay&plan=lifetime`,
      callback_method: "get",
      reference_id: `lifetime_${user.id}_${Date.now()}`,
      customer: {
        name: user.name ?? undefined,
        email: user.email ?? undefined,
        contact: user.phoneNumber ?? undefined,
      },
      notes: {
        userId: user.id,
        plan,
      },
    });

    await prisma.paymentRecord.upsert({
      where: { externalOrderId: paymentLink.id },
      create: {
        userId: user.id,
        billingProfileId: profile.id,
        provider: PaymentProvider.RAZORPAY,
        kind: PaymentKind.ONE_TIME,
        plan: BillingPlan.LIFETIME,
        status: PaymentStatus.PENDING,
        amount,
        currency,
        externalOrderId: paymentLink.id,
        metadata: toJsonValue(paymentLink),
      },
      update: {
        metadata: toJsonValue(paymentLink),
      },
    });

    return {
      provider: "razorpay" as const,
      checkoutUrl: paymentLink.short_url,
      referenceId: paymentLink.id,
    };
  }

  const subscription = await razorpay.subscriptions.create({
    plan_id: getRazorpayPlanId(plan),
    total_count: getRazorpayTotalCount(plan),
    quantity: 1,
    customer_notify: 1,
    notes: {
      userId: user.id,
      plan,
      appBaseUrl: getBaseUrl(),
    },
  });

  await prisma.billingSubscription.upsert({
    where: { externalId: subscription.id },
    create: {
      userId: user.id,
      billingProfileId: profile.id,
      provider: PaymentProvider.RAZORPAY,
      externalId: subscription.id,
      plan: PLAN_TO_ENUM[plan],
      status: BillingStatus.PENDING,
      amount,
      currency,
      metadata: toJsonValue(subscription),
    },
    update: {
      metadata: toJsonValue(subscription),
    },
  });

  await prisma.paymentRecord.upsert({
    where: { externalOrderId: subscription.id },
    create: {
      userId: user.id,
      billingProfileId: profile.id,
      provider: PaymentProvider.RAZORPAY,
      kind: PaymentKind.SUBSCRIPTION,
      plan: PLAN_TO_ENUM[plan],
      status: PaymentStatus.PENDING,
      amount,
      currency,
      externalOrderId: subscription.id,
      metadata: toJsonValue(subscription),
    },
    update: {
      metadata: toJsonValue(subscription),
    },
  });

  return {
    provider: "razorpay" as const,
    checkoutUrl: subscription.short_url,
    referenceId: subscription.id,
  };
}

export async function createBillingCheckout(
  user: User,
  planInput: BillingPlanType,
  providerInput?: PaymentProviderType,
) {
  const plan = toSlugPlan(planInput);
  const provider = toSlugProvider(providerInput);
  const profile = await ensureBillingProfile(user.id, provider);

  if (plan !== "lifetime" && isTrialActive(profile)) {
    return {
      provider,
      trialActive: true,
      trialEndsAt: profile.trialEndsAt?.toISOString() ?? null,
      message: "Free trial is active. No checkout is required yet.",
    };
  }

  if (provider === "stripe") {
    return createStripeCheckout(user, plan, profile);
  }

  return createRazorpayCheckout(user, plan, profile);
}

export async function getBillingStatus(userId: string) {
  const profile = await prisma.billingProfile.findUnique({
    where: { userId },
    include: {
      subscriptions: {
        orderBy: { updatedAt: "desc" },
        take: 5,
      },
      payments: {
        orderBy: { updatedAt: "desc" },
        take: 5,
      },
    },
  });

  if (!profile) {
    return {
      hasBillingProfile: false,
      trialDays: getTrialDays(),
      provider: getDefaultProvider(),
    };
  }

  return {
    hasBillingProfile: true,
    provider: profile.provider,
    status: profile.status,
    currentPlan: profile.currentPlan,
    trialUsed: profile.trialUsed,
    trialStartedAt: profile.trialStartedAt,
    trialEndsAt: profile.trialEndsAt,
    isTrialActive: isTrialActive(profile),
    subscriptions: profile.subscriptions,
    payments: profile.payments,
  };
}

export async function cancelUserSubscription(userId: string, subscriptionId: string) {
  const subscription = await prisma.billingSubscription.findFirst({
    where: {
      id: subscriptionId,
      userId,
    },
    include: {
      billingProfile: true,
    },
  });

  if (!subscription) {
    throw new Error("Subscription not found");
  }

  if (subscription.provider === PaymentProvider.STRIPE) {
    const stripe = getStripeClient();
    await stripe.subscriptions.update(subscription.externalId, {
      cancel_at_period_end: true,
    });
  } else {
    const razorpay = getRazorpayClient() as unknown as RazorpayClient;
    await razorpay.subscriptions.cancel(subscription.externalId, {
      cancel_at_cycle_end: 1,
    });
  }

  return prisma.billingSubscription.update({
    where: { id: subscription.id },
    data: {
      cancelAtPeriodEnd: true,
    },
  });
}

export async function handleStripeWebhook(rawBody: string, signature: string) {
  const stripe = getStripeClient();
  const event = stripe.webhooks.constructEvent(
    rawBody,
    signature,
    getStripeConfig().webhookSecret,
  );

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId = session.metadata?.userId;
      const plan = session.metadata?.plan as BillingPlanSlug | undefined;

      if (!userId || !plan) break;

      const profile = await ensureBillingProfile(userId, "stripe");

      await prisma.paymentRecord.upsert({
        where: { externalOrderId: session.id },
        create: {
          userId,
          billingProfileId: profile.id,
          provider: PaymentProvider.STRIPE,
          kind: plan === "lifetime" ? PaymentKind.ONE_TIME : PaymentKind.SUBSCRIPTION,
          plan: PLAN_TO_ENUM[plan],
          status: PaymentStatus.PAID,
          amount: getAmountForPlan(plan),
          currency: (session.currency ?? getCurrency()).toUpperCase(),
          externalOrderId: session.id,
          externalPaymentId:
            typeof session.payment_intent === "string"
              ? session.payment_intent
              : null,
          externalInvoiceId:
            typeof session.invoice === "string" ? session.invoice : null,
          metadata: toJsonValue(session),
        },
        update: {
          status: PaymentStatus.PAID,
          externalPaymentId:
            typeof session.payment_intent === "string"
              ? session.payment_intent
              : null,
          externalInvoiceId:
            typeof session.invoice === "string" ? session.invoice : null,
          metadata: toJsonValue(session),
        },
      });

      if (plan === "lifetime") {
        await prisma.billingProfile.update({
          where: { id: profile.id },
          data: {
            provider: PaymentProvider.STRIPE,
            currentPlan: BillingPlan.LIFETIME,
            status: BillingStatus.ACTIVE,
            trialUsed: true,
          },
        });
      }

      break;
    }

    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const subscription = event.data.object as Stripe.Subscription;
      const customerId =
        typeof subscription.customer === "string"
          ? subscription.customer
          : subscription.customer.id;
      const profile = await prisma.billingProfile.findFirst({
        where: { customerId },
      });

      if (!profile) break;

      const priceId = subscription.items.data[0]?.price.id;
      const plan = getPlanFromStripePriceId(priceId);

      if (!plan || plan === BillingPlan.LIFETIME) break;

      const status = mapStripeSubscriptionStatus(subscription.status);
      const stripeSubscription = subscription as Stripe.Subscription & {
        current_period_start?: number;
        current_period_end?: number;
      };

      await prisma.billingSubscription.upsert({
        where: { externalId: subscription.id },
        create: {
          userId: profile.userId,
          billingProfileId: profile.id,
          provider: PaymentProvider.STRIPE,
          externalId: subscription.id,
          plan,
          status,
          amount: getAmountForPlan(plan === BillingPlan.MONTHLY ? "monthly" : "yearly"),
          currency: subscription.currency.toUpperCase(),
          currentPeriodStart: unixToDate(stripeSubscription.current_period_start),
          currentPeriodEnd: unixToDate(stripeSubscription.current_period_end),
          cancelAtPeriodEnd: subscription.cancel_at_period_end,
          metadata: toJsonValue(subscription),
        },
        update: {
          status,
          currentPeriodStart: unixToDate(stripeSubscription.current_period_start),
          currentPeriodEnd: unixToDate(stripeSubscription.current_period_end),
          cancelAtPeriodEnd: subscription.cancel_at_period_end,
          metadata: toJsonValue(subscription),
        },
      });

      await prisma.billingProfile.update({
        where: { id: profile.id },
        data: {
          provider: PaymentProvider.STRIPE,
          currentPlan: plan,
          status,
          trialUsed: true,
        },
      });

      break;
    }

    case "invoice.payment_failed": {
      const invoice = event.data.object as Stripe.Invoice;
      const stripeInvoice = invoice as Stripe.Invoice & {
        payment_intent?: string | { id?: string } | null;
      };
      const paymentIntent =
        typeof stripeInvoice.payment_intent === "string"
          ? stripeInvoice.payment_intent
          : stripeInvoice.payment_intent?.id;

      if (paymentIntent) {
        await prisma.paymentRecord.updateMany({
          where: { externalPaymentId: paymentIntent },
          data: { status: PaymentStatus.FAILED },
        });
      }

      break;
    }

    default:
      break;
  }

  return event.type;
}

export async function handleRazorpayWebhook(rawBody: string, signature: string) {
  const expected = crypto
    .createHmac("sha256", getRazorpayConfig().webhookSecret)
    .update(rawBody)
    .digest("hex");

  if (expected !== signature) {
    throw new Error("Invalid Razorpay webhook signature");
  }

  const event = JSON.parse(rawBody) as RazorpayWebhookEvent;

  switch (event.event) {
    case "subscription.activated":
    case "subscription.charged":
    case "subscription.cancelled": {
      const entity = event.payload.subscription?.entity;
      if (!entity?.id) break;

      const subscription = await prisma.billingSubscription.findUnique({
        where: { externalId: entity.id },
      });

      if (!subscription) break;

      const status = mapRazorpaySubscriptionStatus(entity.status);

      await prisma.billingSubscription.update({
        where: { id: subscription.id },
        data: {
          status,
          currentPeriodStart: unixToDate(entity.current_start),
          currentPeriodEnd: unixToDate(entity.current_end),
          metadata: toJsonValue(entity),
        },
      });

      await prisma.billingProfile.update({
        where: { id: subscription.billingProfileId },
        data: {
          provider: PaymentProvider.RAZORPAY,
          currentPlan: subscription.plan,
          status,
          trialUsed: true,
        },
      });

      break;
    }

    case "payment_link.paid": {
      const paymentLink = event.payload.payment_link?.entity;
      const payment = event.payload.payment?.entity;

      if (!paymentLink?.id) break;

      const record = await prisma.paymentRecord.findUnique({
        where: { externalOrderId: paymentLink.id },
      });

      if (!record) break;

      await prisma.paymentRecord.update({
        where: { id: record.id },
        data: {
          status: PaymentStatus.PAID,
          externalPaymentId: payment?.id ?? null,
          metadata: toJsonValue({
            paymentLink,
            payment,
          }),
        },
      });

      if (record.plan === BillingPlan.LIFETIME) {
        await prisma.billingProfile.update({
          where: { id: record.billingProfileId },
          data: {
            provider: PaymentProvider.RAZORPAY,
            currentPlan: BillingPlan.LIFETIME,
            status: BillingStatus.ACTIVE,
            trialUsed: true,
          },
        });
      }

      break;
    }

    default:
      break;
  }

  return event.event;
}
