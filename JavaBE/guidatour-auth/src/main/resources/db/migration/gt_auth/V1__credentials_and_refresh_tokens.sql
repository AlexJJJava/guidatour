-- Schema gt_auth (modulo auth): credenziali e refresh token.
-- id_user è il riferimento logico a gt_users.users: nessuna FK tra schemi di moduli diversi (vedi JavaBE/README.md).
-- Scritto per MySQL 8 e compatibile con H2 in modalità MySQL (test).

CREATE TABLE credentials (
  id_user BIGINT UNSIGNED NOT NULL COMMENT 'Utente (gt_users.users.id_user), riferimento logico senza FK',
  password_hash VARCHAR(255) NOT NULL COMMENT 'Hash della password con prefisso dell''algoritmo ({argon2}...): mai la password in chiaro',
  failed_login_count INT NOT NULL DEFAULT 0 COMMENT 'Password errate consecutive dall''ultimo accesso riuscito',
  locked_until DATETIME(6) NULL COMMENT 'Account bloccato fino a questa data e ora (UTC) dopo troppi tentativi errati',
  password_changed_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) COMMENT 'Data e ora dell''ultima impostazione della password (UTC)',
  CONSTRAINT pk_credentials PRIMARY KEY (id_user)
);

CREATE TABLE refresh_tokens (
  id_refresh_token BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identificativo univoco (chiave primaria, autoincrementale)',
  id_user BIGINT UNSIGNED NOT NULL COMMENT 'Utente (gt_users.users.id_user), riferimento logico senza FK',
  family_id CHAR(36) NOT NULL COMMENT 'Catena di rotazione nata da un login: se un token già usato viene ripresentato si revoca tutta la catena',
  token_hash CHAR(64) NOT NULL COMMENT 'SHA-256 esadecimale del token: il token in chiaro non viene mai salvato',
  issued_at DATETIME(6) NOT NULL COMMENT 'Data e ora di emissione (UTC)',
  expires_at DATETIME(6) NOT NULL COMMENT 'Data e ora di scadenza (UTC)',
  revoked_at DATETIME(6) NULL COMMENT 'Data e ora di revoca (UTC): rotazione, logout o riuso sospetto',
  CONSTRAINT pk_refresh_tokens PRIMARY KEY (id_refresh_token),
  CONSTRAINT uk_refresh_tokens_token_hash UNIQUE (token_hash)
);

CREATE INDEX ix_refresh_tokens_family_id ON refresh_tokens (family_id);
CREATE INDEX ix_refresh_tokens_id_user ON refresh_tokens (id_user);
