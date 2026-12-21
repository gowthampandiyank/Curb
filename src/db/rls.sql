-- Curb Defense-in-Depth PostgreSQL Row-Level Security (RLS) Policies
-- Each request sets `app.current_user_id` to the server-verified authenticated UID.
-- Application routes also explicitly filter every query by `req.curbProfile.userId`.

ALTER TABLE bank_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE salary_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_security_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE active_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS curb_bank_accounts_owner ON bank_accounts;
CREATE POLICY curb_bank_accounts_owner ON bank_accounts
  USING (user_id = current_setting('app.current_user_id', true))
  WITH CHECK (user_id = current_setting('app.current_user_id', true));

DROP POLICY IF EXISTS curb_transactions_owner ON transactions;
CREATE POLICY curb_transactions_owner ON transactions
  USING (user_id = current_setting('app.current_user_id', true))
  WITH CHECK (user_id = current_setting('app.current_user_id', true));

DROP POLICY IF EXISTS curb_salary_entries_owner ON salary_entries;
CREATE POLICY curb_salary_entries_owner ON salary_entries
  USING (user_id = current_setting('app.current_user_id', true))
  WITH CHECK (user_id = current_setting('app.current_user_id', true));

DROP POLICY IF EXISTS curb_security_profiles_owner ON user_security_profiles;
CREATE POLICY curb_security_profiles_owner ON user_security_profiles
  USING (user_id = current_setting('app.current_user_id', true))
  WITH CHECK (user_id = current_setting('app.current_user_id', true));

DROP POLICY IF EXISTS curb_active_sessions_owner ON active_sessions;
CREATE POLICY curb_active_sessions_owner ON active_sessions
  USING (user_id = current_setting('app.current_user_id', true))
  WITH CHECK (user_id = current_setting('app.current_user_id', true));

DROP POLICY IF EXISTS curb_audit_logs_owner ON audit_logs;
CREATE POLICY curb_audit_logs_owner ON audit_logs
  USING (user_id = current_setting('app.current_user_id', true))
  WITH CHECK (user_id = current_setting('app.current_user_id', true));
