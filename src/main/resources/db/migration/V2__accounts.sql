CREATE TABLE universities (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 domain text NOT NULL UNIQUE CHECK(domain=lower(domain))
);
INSERT INTO universities(domain) VALUES ('${domain}');
CREATE TABLE departments (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 university_id int NOT NULL REFERENCES universities,
 name text NOT NULL, UNIQUE(university_id,name)
);
CREATE TABLE users (
 id uuid PRIMARY KEY, email text UNIQUE NOT NULL CHECK(email=lower(btrim(email))),
 password_hash text NOT NULL, full_name text NOT NULL,
 status text NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','ACTIVE','DISABLED')),
 verified_at timestamptz, session_version int NOT NULL DEFAULT 0,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(status <> 'ACTIVE' OR verified_at IS NOT NULL)
);
CREATE TABLE roles (name text PRIMARY KEY);
INSERT INTO roles VALUES ('STUDENT'),('ORGANIZER'),('FACULTY'),('ADMIN');
CREATE TABLE user_roles (
 user_id uuid REFERENCES users, role text REFERENCES roles, PRIMARY KEY(user_id,role)
);
CREATE TABLE student_profiles (
 user_id uuid PRIMARY KEY REFERENCES users, roll_number text NOT NULL UNIQUE CHECK(roll_number=upper(btrim(roll_number))),
 department_id int NOT NULL REFERENCES departments, branch text NOT NULL,
 graduation_year int NOT NULL CHECK(graduation_year BETWEEN 2000 AND 2200)
);
CREATE INDEX profile_dept ON student_profiles(department_id);
CREATE TABLE email_verification_tokens (
 token_hash text PRIMARY KEY, user_id uuid NOT NULL UNIQUE REFERENCES users,
 expires_at timestamptz NOT NULL
);
CREATE TABLE password_reset_tokens (
 token_hash text PRIMARY KEY, user_id uuid NOT NULL UNIQUE REFERENCES users,
 expires_at timestamptz NOT NULL
);
ALTER TABLE events
 ADD COLUMN starts_at timestamptz, ADD COLUMN ends_at timestamptz,
 ADD COLUMN registration_deadline timestamptz, ADD COLUMN organizer_name text,
 ADD COLUMN image_ref text, ADD COLUMN status text NOT NULL DEFAULT 'PUBLISHED'
 CHECK(status IN ('PUBLISHED','CANCELLED','CLOSED','DRAFT')),
 ADD COLUMN created_at timestamptz NOT NULL DEFAULT now(),
 ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now(),
 ADD CHECK(ends_at IS NULL OR (starts_at IS NOT NULL AND ends_at>starts_at)),
 ADD CHECK(registration_deadline IS NULL OR starts_at IS NULL OR registration_deadline<=starts_at);
CREATE INDEX events_schedule ON events(status,starts_at);
ALTER TABLE tickets ADD COLUMN user_id uuid REFERENCES users, ADD COLUMN booked_at timestamptz,
 ADD CONSTRAINT one_user_ticket UNIQUE(user_id,event_id);
CREATE TABLE booking_history (
 ticket_id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users,
 event_id int NOT NULL REFERENCES events, booked_at timestamptz NOT NULL,
 cancelled_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX history_owner ON booking_history(user_id,cancelled_at);
