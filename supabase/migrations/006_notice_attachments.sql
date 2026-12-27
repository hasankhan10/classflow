-- =============================================================================
-- ClassFlow — Notice PDF Attachments
-- Migration: 006_notice_attachments.sql
-- =============================================================================

alter table public.notices
  add column if not exists attachment_url text,
  add column if not exists attachment_name text;
