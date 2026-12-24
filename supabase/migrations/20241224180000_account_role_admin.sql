-- Add admin as a login-only operator role. Public sign-up never assigns this.
-- Run this file to completion before 20241224181000 (new enum values cannot be used
-- in the same transaction on some Postgres versions).

alter type public.account_role add value if not exists 'admin';
