# Project Template

A Turborepo starter for SaaS-style products with shared packages and a Next.js app that already includes:

- email/phone auth with OTP and password login
- forgot-password flow with old-password reuse protection
- billing foundation for Stripe and Razorpay
- local and S3-compatible storage support
- shared Zod validation and Prisma database package
- shadcn/ui, motion, and shared UI components
- Vitest-based workspace testing

## Workspace Layout

- `apps/web`: main product app
- `apps/docs`: docs or secondary app
- `packages/db`: Prisma schema, generated client, DB helpers
- `packages/zod`: shared schemas and request validation
- `packages/ui`: shared component package
- `scripts`: local infrastructure and seed scripts

## Prerequisites

- `bun` 1.3+
- `Node.js` 18+
- Docker for local Postgres/Redis helpers

## Initial Setup

1. Install dependencies:
```bash
bun install
```

2. Create env files:
```bash
cp apps/web/.env.example apps/web/.env.local
cp packages/db/.env.example packages/db/.env
```

3. Start local infrastructure if needed:
```bash
bun run scripts/database-start.js
bun run scripts/redis-start.js
```

4. Generate Prisma client and run migrations:
```bash
cd packages/db
bun run db:generate
bun run db:migrate
cd ../..
```

5. Seed demo data:
```bash
bun run seed
```

6. Start the apps:
```bash
bun run dev
```

## Demo Seed Account

The seed script creates or updates a demo account:

- email: `demo@example.com`
- phone: `+919876543210`
- password: `DemoPass@123`

You can override these with:

- `SEED_DEMO_EMAIL`
- `SEED_DEMO_PHONE`
- `SEED_DEMO_PASSWORD`
- `SEED_DEMO_NAME`

## Common Commands

```bash
bun run dev
bun run lint
bun run check-types
bun run test
bun run test:coverage
bun run build
bun run verify
bun run seed
```

`bun run verify` runs the main local quality gate:

- lint
- type-checks
- tests
- build

## Environment Files

### Web App

Use [apps/web/.env.example](/home/om-mishra/Desktop/projects/project-template/apps/web/.env.example) as the template for:

- auth secrets and OAuth keys
- database and Redis connections
- Stripe and Razorpay test/live keys
- local or S3-compatible storage configuration

### Database Package

Use [packages/db/.env.example](/home/om-mishra/Desktop/projects/project-template/packages/db/.env.example) for the Prisma database connection.

## Payments

The billing layer supports:

- `monthly`
- `yearly`
- `lifetime`
- free-trial gating before checkout

Provider selection is controlled by env flags:

- `PAYMENT_PROVIDER_DEFAULT=stripe|razorpay`
- `PAYMENT_ENVIRONMENT=development|production`

You still need to configure your real Stripe price IDs and Razorpay plan IDs before production use.

## Storage

The storage layer supports:

- `STORAGE_DRIVER=local` for development
- `STORAGE_DRIVER=s3` for AWS S3, Cloudflare R2, MinIO, and similar services
- signed upload and download URLs
- avatar and document file flows

## Testing

Vitest is configured for the workspace.

Current test targets include:

- shared Zod schema validation
- identifier normalization helpers
- signed URL token verification helpers

Add more tests close to the package or app code they cover.

## Notes

- OTP delivery is structured and testable locally, but real email/SMS providers must still be wired for production.
- Some newer infrastructure lives under versioned endpoints like `/api/v1/...`; older routes remain as working legacy routes.
