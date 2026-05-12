# ST Guvenlik Backend (MySQL)

## Database Provider
This backend uses MySQL via Prisma.

## Environment
Set `DATABASE_URL` in `.env`:

`mysql://root:MeMo3090%2A@localhost:3306/camera_erp`

## Create Database (if missing)
Run this in MySQL client:

```sql
CREATE DATABASE IF NOT EXISTS camera_erp
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

PowerShell one-liner (if `mysql` CLI is installed):

```powershell
mysql -h localhost -P 3306 -u root -p -e "CREATE DATABASE IF NOT EXISTS camera_erp CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```

## Prisma Commands

Generate client:

```bash
npm run db:generate --workspace=backend
```

Create and apply migration:

```bash
npm run db:migrate --workspace=backend -- --name init_mysql
```

Seed data:

```bash
npm run db:seed --workspace=backend
```

## Service Jobs MVP

Approving a quote creates a `ServiceJob` with a unique field code such as `ST-2026-0001` and an initial `ServiceJobLog`. The next UI step is a small Jobs page that lists job code, customer, source quote, status, and log notes so field technicians can look up stickers/camera labels by code.
