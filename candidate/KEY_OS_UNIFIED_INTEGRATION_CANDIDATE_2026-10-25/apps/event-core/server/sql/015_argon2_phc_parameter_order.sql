-- node-argon2 emits PHC parameters in m,p,t order; preserve compatibility with earlier m,t,p hashes.
-- Existing 014 hashes remain valid. This additive migration broadens the accepted parameter ordering only.
BEGIN;

ALTER TABLE key_user_credentials
  DROP CONSTRAINT IF EXISTS key_user_credentials_password_hash_check,
  ADD CONSTRAINT key_user_credentials_password_hash_check
    CHECK (
      password_hash IS NULL OR
      password_hash ~ '^\\$argon2id\\$v=19\\$m=[1-9][0-9]*,(t=[1-9][0-9]*,p=[1-9][0-9]*|p=[1-9][0-9]*,t=[1-9][0-9]*)\\$[A-Za-z0-9+/]+={0,2}\\$[A-Za-z0-9+/]+={0,2}$'
    );

COMMENT ON CONSTRAINT key_user_credentials_password_hash_check ON key_user_credentials IS
  'Accepts Argon2id PHC v=19 hashes with either m,t,p or m,p,t parameter order.';

COMMIT;
