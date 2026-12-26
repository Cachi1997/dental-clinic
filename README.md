# Dental Clinic

[![CI](https://github.com/Cachi1997/dental-clinic/actions/workflows/ci.yml/badge.svg)](https://github.com/Cachi1997/dental-clinic/actions/workflows/ci.yml)

Management system for a dental clinic: patients, appointments across multiple chairs,
clinical notes, treatment plans and payments.

![The schedule, the dental chart, a treatment plan with its payments and the monthly report](docs/demo.gif)

The people and the prices in the recording are invented.

> **Status:** in development. The API and the client manage patients,
> practitioners, chairs, procedures, insurers and insurance plans, with
> what each plan covers. The client shows the
> schedule of the day and the week, where appointments are booked, moved and marked as
> attended, missed or cancelled. The opening hours are kept in profiles, such as
> summer and winter: one is the default, and the others can replace it on some
> dates. A practitioner can have profiles of their own. Holidays, vacations or
> courses block the schedule of the clinic or of a practitioner. Treatment plans
> keep the prices and the insurance coverage of the day when they were made, can be
> corrected while they are pending, and are printed with the letterhead of the
> clinic (`client/src/lib/clinic.ts`). The patient pays an approved plan in
> parts, and the balance is always up to date. A single visit is charged in one
> step. Practitioners write the clinical notes of each patient, which are never
> changed: a correction is another note, with its reason. They also mark the state
> of each tooth in a chart, which keeps every mark before. Radiographs, photos and
> signed papers are stored in the database, with the rest of the history. A monthly
> report has the work done, the payments and the appointments. What the insurers pay
> is stored for each item, so what they owe, reject or pay in part can be seen. Every other change is
> stored in `audit_logs` by the triggers of the database, with who made it.

## Tech stack

| Layer    | Tools                                                                  |
| -------- | ---------------------------------------------------------------------- |
| Client   | React 19, Vite, TypeScript, React Router, TanStack Query, Tailwind CSS |
| Server   | Express 5, Prisma 7                                                    |
| Database | PostgreSQL 18                                                          |
| Shared   | Zod schemas used by client and server                                  |
| Tooling  | npm workspaces, ESLint, Prettier, Vitest, Supertest, GitHub Actions    |

## Project structure

```
├── client/   React app (Vite)
├── server/   Express API + Prisma
└── shared/   Zod schemas and the types derived from them
```

## Getting started

### Prerequisites

- Node.js 22
- npm 11
- PostgreSQL 18, running locally on port 5432. The standard installers include the
  `btree_gist` extension, which the database schema requires.

### Setup

1. Install the dependencies for every workspace from the repository root:

   ```bash
   npm install
   ```

2. Create the database user and the database. Connect as the `postgres` superuser
   (with `psql -U postgres` or pgAdmin) and run:

   ```sql
   CREATE ROLE dental_clinic WITH LOGIN PASSWORD 'change-me' CREATEDB;
   CREATE DATABASE dental_clinic_db OWNER dental_clinic;
   ```

   `CREATEDB` is required: `prisma migrate dev` creates a temporary shadow database to
   check the migrations.

3. Create the server environment file from the example and set the password you chose
   in the previous step:

   ```bash
   cp server/.env.example server/.env
   ```

4. Apply the database migrations and generate the Prisma client:

   ```bash
   npm run db:migrate --workspace server
   npm run db:generate --workspace server
   ```

   Run `db:generate` again every time the Prisma schema changes.

5. Start the API and the client:

   ```bash
   npm run dev
   ```

   The client runs on http://localhost:5173 and the API on http://localhost:4000. In
   development the client sends every `/api` request through the Vite proxy, so it never
   needs the API URL.

   The first time, the page asks to create the first user, who is a practitioner and
   creates the others. Practitioners can see everything; receptionists cannot see the
   clinical notes or the users.

## Scripts

| Command                | Description                             |
| ---------------------- | --------------------------------------- |
| `npm run dev`          | Start the API and the client            |
| `npm run dev:server`   | Start only the API                      |
| `npm run dev:client`   | Start only the client                   |
| `npm run build`        | Build the client                        |
| `npm run preview`      | Preview the client build                |
| `npm run lint`         | Lint every workspace                    |
| `npm run format`       | Format every file with Prettier         |
| `npm run format:check` | Check formatting without changing files |
| `npm test`             | Run the test suites                     |

Database scripts live in the `server` workspace:

| Command                                      | Description                               |
| -------------------------------------------- | ----------------------------------------- |
| `npm run db:migrate --workspace server`      | Apply pending database migrations         |
| `npm run db:generate --workspace server`     | Generate the Prisma client                |
| `npm run db:studio --workspace server`       | Open Prisma Studio                        |
| `npm run db:migrate:test --workspace server` | Apply the migrations to the test database |

## Testing

The client tests need no setup: `npm test --workspace client` runs them on their own.

The server tests call the real API against a separate PostgreSQL database, so your
development data is never touched.

1. Create the test database. Connect as the `postgres` superuser and run:

   ```sql
   CREATE DATABASE dental_clinic_test OWNER dental_clinic;
   ```

2. Create `server/.env.test` with a `DATABASE_URL` that points to `dental_clinic_test`:

   ```
   DATABASE_URL="postgresql://dental_clinic:change-me@localhost:5432/dental_clinic_test?schema=public"
   ```

   The database name **must end in `_test`**. Every test empties the database before it
   runs, so the test setup refuses to start against any other database.

3. Apply the migrations to the test database:

   ```bash
   npm run db:migrate:test --workspace server
   ```

4. Run the tests from the repository root:

   ```bash
   npm test
   ```

## Continuous integration

GitHub Actions runs on every push: formatting check, lint, typecheck of every
workspace, client build and the test suite against a PostgreSQL 18 service
container. See [`.github/workflows/ci.yml`](.github/workflows/ci.yml).
