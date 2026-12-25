-- On its own: PostgreSQL cannot use a new value in the same transaction that
-- adds it, and each migration is a transaction.
ALTER TYPE "treatment_plan_status" ADD VALUE 'VOIDED';
