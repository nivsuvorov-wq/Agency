-- Disposable local PostgreSQL acceptance only. Never reuse this credential outside the test container.
CREATE ROLE keyos_bootstrap_owner LOGIN NOINHERIT PASSWORD 'keyos_bootstrap_local_only';
