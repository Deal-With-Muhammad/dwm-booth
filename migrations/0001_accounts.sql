-- Accounts for Booth. Shooting a strip never needs one: an account exists so
-- the paid designs follow you between devices. Times are milliseconds since 1970.

create table users (
  id text primary key,
  email text not null unique,
  created_at integer not null,
  last_sign_in_at integer,
  -- Booth Plus: every design, every filter, no watermark.
  plus integer not null default 0,
  plus_since integer
);

-- One waiting sign-in code per email. Only its hash is kept, and only for ten
-- minutes: there is nothing here to leak once a code has expired.
create table login_codes (
  email text primary key,
  code_hash text not null,
  tries integer not null default 0,
  expires_at integer not null,
  sent_at integer not null
);
