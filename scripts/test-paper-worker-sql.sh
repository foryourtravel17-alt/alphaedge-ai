#!/usr/bin/env bash
set -euo pipefail
: "${DATABASE_URL:?Set DATABASE_URL to a disposable PostgreSQL database}"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f tests/sql/worker-bootstrap.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20261224054613_harden_paper_worker_ledger_events.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20261224150000_owner_only_paper_accounts.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f tests/sql/worker-commit.test.sql
