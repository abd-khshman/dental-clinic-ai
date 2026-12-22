-- 001_initial_schema.sql
-- Initial schema for the Dental Clinic AI System.
-- Money is NUMERIC(10,3) (Jordanian dinar, 3 decimals = fils).
-- Patient balance is NEVER stored: it is computed as SUM(visits.cost) - SUM(payments.amount),
-- ignoring soft-deleted rows (deleted_at IS NOT NULL).

BEGIN;

-- 1. users: staff who log in (never patients)
CREATE TABLE users (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name          TEXT        NOT NULL,
  email         TEXT        NOT NULL UNIQUE,
  password_hash TEXT        NOT NULL,
  role          TEXT        NOT NULL CHECK (role IN ('doctor', 'secretary')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. patients: one row per clinic file
CREATE TABLE patients (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  file_number   TEXT        NOT NULL UNIQUE,
  full_name     TEXT        NOT NULL,
  phone         TEXT,
  medical_notes TEXT,
  deleted_at    TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. visits: each treatment is a charge (adds to what the patient owes)
CREATE TABLE visits (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  patient_id  BIGINT        NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
  visit_date  DATE          NOT NULL,
  treatment   TEXT          NOT NULL,
  cost        NUMERIC(10,3) NOT NULL CHECK (cost >= 0),
  created_by  BIGINT        NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  deleted_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ   NOT NULL DEFAULT now()
);

-- 4. payments: money received (subtracts from what the patient owes)
CREATE TABLE payments (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  patient_id  BIGINT        NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
  amount      NUMERIC(10,3) NOT NULL CHECK (amount > 0),
  paid_at     TIMESTAMPTZ   NOT NULL DEFAULT now(),
  note        TEXT,
  created_by  BIGINT        NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  deleted_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ   NOT NULL DEFAULT now()
);

-- 5. audit_log: who did what, to which row, and what changed
CREATE TABLE audit_log (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id     BIGINT      NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  action      TEXT        NOT NULL CHECK (action IN ('create', 'update', 'delete')),
  entity      TEXT        NOT NULL CHECK (entity IN ('patient', 'visit', 'payment', 'user')),
  entity_id   BIGINT      NOT NULL,  -- no FK: it can point to different tables depending on entity
  changes     JSONB,                 -- e.g. {"cost": {"old": 20.000, "new": 25.000}}
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes (PostgreSQL does NOT auto-index foreign keys)
CREATE INDEX idx_visits_patient_date   ON visits    (patient_id, visit_date);
CREATE INDEX idx_payments_patient_date ON payments  (patient_id, paid_at);
CREATE INDEX idx_audit_log_entity      ON audit_log (entity, entity_id);
CREATE INDEX idx_audit_log_user        ON audit_log (user_id);

COMMIT;
