-- 002_payment_type_and_date.sql
-- Lets the payments table also record money given back to a patient (a refund),
-- and stores the day of the payment without a time, like visits.visit_date.
-- Patient balance is now: SUM(visits.cost) - SUM(payments) + SUM(refunds).

BEGIN;

-- The amount is always above 0. The type says which way the money moved.
-- There is no default, so a forgotten type is an error and not a silent 'payment'.
ALTER TABLE payments
  ADD COLUMN type TEXT NOT NULL CHECK (type IN ('payment', 'refund'));

-- created_at already stores when the row was added, so this column only needs the day.
ALTER TABLE payments RENAME COLUMN paid_at TO payment_date;

ALTER TABLE payments
  ALTER COLUMN payment_date DROP DEFAULT,
  ALTER COLUMN payment_date TYPE DATE;

COMMIT;
