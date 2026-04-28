CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE user_role AS ENUM ('teacher', 'principal');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'content_status') THEN
    CREATE TYPE content_status AS ENUM ('uploaded', 'pending', 'approved', 'rejected');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role user_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS content (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(180) NOT NULL,
  subject VARCHAR(50) NOT NULL,
  description TEXT,
  file_path TEXT NOT NULL,
  file_mime_type VARCHAR(50) NOT NULL,
  file_size BIGINT NOT NULL,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  rotation_duration_seconds INTEGER,
  status content_status NOT NULL DEFAULT 'uploaded',
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT content_time_window_valid CHECK (end_time > start_time),
  CONSTRAINT content_rotation_positive CHECK (rotation_duration_seconds IS NULL OR rotation_duration_seconds > 0)
);

CREATE TABLE IF NOT EXISTS content_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject VARCHAR(50) NOT NULL,
  rotation_duration_seconds INTEGER NOT NULL DEFAULT 300,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT slot_duration_positive CHECK (rotation_duration_seconds > 0),
  CONSTRAINT unique_teacher_subject_slot UNIQUE (teacher_id, subject)
);

CREATE TABLE IF NOT EXISTS content_schedule (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slot_id UUID NOT NULL REFERENCES content_slots(id) ON DELETE CASCADE,
  content_id UUID NOT NULL REFERENCES content(id) ON DELETE CASCADE,
  sequence_order INTEGER NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT schedule_sequence_positive CHECK (sequence_order > 0),
  CONSTRAINT unique_slot_order UNIQUE (slot_id, sequence_order),
  CONSTRAINT unique_slot_content UNIQUE (slot_id, content_id)
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);
CREATE INDEX IF NOT EXISTS idx_content_teacher_status ON content (teacher_id, status);
CREATE INDEX IF NOT EXISTS idx_content_subject_status ON content (subject, status);
CREATE INDEX IF NOT EXISTS idx_content_time_window ON content (start_time, end_time);
CREATE INDEX IF NOT EXISTS idx_content_approved_at ON content (approved_at);
CREATE INDEX IF NOT EXISTS idx_slots_teacher_subject ON content_slots (teacher_id, subject);
CREATE INDEX IF NOT EXISTS idx_schedule_slot_order ON content_schedule (slot_id, sequence_order);
CREATE INDEX IF NOT EXISTS idx_schedule_content_active ON content_schedule (content_id, is_active);
