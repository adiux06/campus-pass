CREATE TABLE IF NOT EXISTS events (
  id integer PRIMARY KEY, title text NOT NULL, venue text NOT NULL,
  category text NOT NULL, description text NOT NULL,
  capacity integer NOT NULL CHECK (capacity > 0),
  remaining integer NOT NULL CHECK (remaining BETWEEN 0 AND capacity)
);
CREATE TABLE IF NOT EXISTS tickets (
  id uuid PRIMARY KEY, event_id integer NOT NULL REFERENCES events(id),
  email text NOT NULL, UNIQUE(event_id, email)
);
INSERT INTO events VALUES
 (1,'Midnight Frequencies','Open-air theatre','Live music','Three student bands share the stage for an evening of original music.',40,40),
 (2,'Build After Hours','Innovation lab','Workshop','Bring a laptop and build a small hardware prototype with the robotics club.',12,12),
 (3,'The Last Frame','Screening room','Film','A student short-film screening followed by a conversation with the filmmakers.',24,24)
ON CONFLICT (id) DO NOTHING;
