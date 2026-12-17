-- Guests play without signing up: a generated name, a session cookie, real ratings. They can save the account later.
ALTER TABLE users ADD COLUMN is_guest INTEGER NOT NULL DEFAULT 0;
