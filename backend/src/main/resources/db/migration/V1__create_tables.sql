CREATE TABLE users (
  id UUID PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  dni VARCHAR(8) NOT NULL UNIQUE,
  email VARCHAR(254) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  district VARCHAR(100),
  phone VARCHAR(20),
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  anonymous_default BOOLEAN NOT NULL DEFAULT TRUE,
  share_contact_default BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX idx_users_email ON users(email);
CREATE TABLE auth_codes (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash VARCHAR(100) NOT NULL,
  purpose VARCHAR(20) NOT NULL,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  consumed_at TIMESTAMP WITH TIME ZONE
);
CREATE INDEX idx_auth_codes_user ON auth_codes(user_id, purpose);
CREATE TABLE reports (
  id UUID PRIMARY KEY,
  code VARCHAR(32) NOT NULL UNIQUE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  type VARCHAR(80) NOT NULL,
  description VARCHAR(500) NOT NULL,
  occurred_at TIMESTAMP NOT NULL,
  district VARCHAR(100) NOT NULL,
  address VARCHAR(250) NOT NULL,
  identity_mode VARCHAR(10) NOT NULL,
  contact_phone VARCHAR(20),
  contact_email VARCHAR(254),
  status VARCHAR(20) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL,
  attended_at TIMESTAMP WITH TIME ZONE
);
CREATE INDEX idx_reports_user_created ON reports(user_id, created_at);
CREATE INDEX idx_reports_public_map ON reports(district, type, created_at);
CREATE TABLE evidence (
  id UUID PRIMARY KEY,
  report_id UUID NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  filename VARCHAR(180) NOT NULL,
  content_type VARCHAR(80) NOT NULL,
  size_bytes BIGINT NOT NULL,
  content BYTEA NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX idx_evidence_report ON evidence(report_id);
