-- Schema gt_users (modulo users): account, tipologica dei ruoli e ruoli approvati per ruolo.
-- Allineato a docs/data-model/mysql/guidatour_mysql_schema.sql. Le password NON stanno qui: sono nel modulo auth (gt_auth).
-- Scritto per MySQL 8 e compatibile con H2 in modalità MySQL (test): niente ENGINE/CHARSET (default di MySQL 8: InnoDB, utf8mb4).

CREATE TABLE roles (
  id_role BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identificativo univoco (chiave primaria, autoincrementale)',
  code VARCHAR(50) NOT NULL COMMENT 'Codice del ruolo usato da backend e app (guida, tourOperator, accompagnatore, admin)',
  label VARCHAR(100) NOT NULL COMMENT 'Nome del ruolo mostrato all''utente',
  description VARCHAR(255) NULL COMMENT 'Descrizione del ruolo',
  requires_approval BOOLEAN NOT NULL DEFAULT FALSE COMMENT 'TRUE = il ruolo va approvato da un amministratore prima di essere attivo',
  sort_order INT NOT NULL DEFAULT 0 COMMENT 'Ordine di visualizzazione negli elenchi',
  active BOOLEAN NOT NULL DEFAULT TRUE COMMENT 'TRUE = ruolo selezionabile, FALSE = disattivato',
  CONSTRAINT pk_roles PRIMARY KEY (id_role),
  CONSTRAINT uk_roles_code UNIQUE (code)
);

CREATE TABLE users (
  id_user BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identificativo univoco (chiave primaria, autoincrementale)',
  auth_uid CHAR(36) NULL COMMENT 'Identificativo dell''utente in Supabase Auth (uuid), solo per la migrazione dei dati esistenti',
  email VARCHAR(254) NOT NULL COMMENT 'Email dell''account, univoca, sempre minuscola',
  provider VARCHAR(30) NOT NULL DEFAULT 'email' COMMENT 'Modalità di accesso usata alla registrazione (email, google, ...)',
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) COMMENT 'Data e ora di creazione (UTC)',
  CONSTRAINT pk_users PRIMARY KEY (id_user),
  CONSTRAINT uk_users_auth_uid UNIQUE (auth_uid),
  CONSTRAINT uk_users_email UNIQUE (email)
);

CREATE TABLE user_roles (
  id_user_role BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identificativo univoco (chiave primaria, autoincrementale)',
  id_user BIGINT UNSIGNED NOT NULL COMMENT 'Utente a cui è assegnato il ruolo',
  id_role BIGINT UNSIGNED NOT NULL COMMENT 'Ruolo richiesto o assegnato',
  status VARCHAR(20) NOT NULL DEFAULT 'in_attesa' COMMENT 'Stato del ruolo: in_attesa, approvato, rifiutato, sospeso',
  requested_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) COMMENT 'Data e ora della richiesta del ruolo (UTC)',
  decided_at DATETIME(6) NULL COMMENT 'Data e ora dell''approvazione o del rifiuto (UTC)',
  id_user_decided_by BIGINT UNSIGNED NULL COMMENT 'Amministratore che ha approvato o rifiutato il ruolo',
  CONSTRAINT pk_user_roles PRIMARY KEY (id_user_role),
  CONSTRAINT uk_user_roles_id_user_id_role UNIQUE (id_user, id_role),
  CONSTRAINT ck_user_roles_status CHECK (status IN ('in_attesa','approvato','rifiutato','sospeso')),
  CONSTRAINT fk_user_roles_id_user FOREIGN KEY (id_user) REFERENCES users (id_user) ON DELETE CASCADE,
  CONSTRAINT fk_user_roles_id_role FOREIGN KEY (id_role) REFERENCES roles (id_role) ON DELETE RESTRICT,
  CONSTRAINT fk_user_roles_id_user_decided_by FOREIGN KEY (id_user_decided_by) REFERENCES users (id_user) ON DELETE SET NULL
);

INSERT INTO roles (code, label, requires_approval, sort_order) VALUES
  ('guida', 'Guida turistica', TRUE, 10),
  ('tourOperator', 'Tour operator', TRUE, 20),
  ('accompagnatore', 'Accompagnatore turistico', TRUE, 30),
  ('admin', 'Amministratore', FALSE, 90);
