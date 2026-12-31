-- Automatically generate event IDs
CREATE SEQUENCE events_id_seq;

SELECT setval(
    'events_id_seq',
    COALESCE((SELECT MAX(id) FROM events), 0) + 1,
    false
);

ALTER SEQUENCE events_id_seq OWNED BY events.id;

ALTER TABLE events
    ALTER COLUMN id SET DEFAULT nextval('events_id_seq');

-- Event ownership and faculty review
ALTER TABLE events
    ADD COLUMN organizer_id uuid REFERENCES users(id),
    ADD COLUMN reviewed_by uuid REFERENCES users(id),
    ADD COLUMN reviewed_at timestamptz,
    ADD COLUMN submitted_at timestamptz,
    ADD COLUMN review_comment text;

-- Extend event lifecycle
ALTER TABLE events
    DROP CONSTRAINT events_status_check;

ALTER TABLE events
    ADD CONSTRAINT events_status_check
    CHECK (status IN (
        'DRAFT',
        'PENDING_APPROVAL',
        'PUBLISHED',
        'REJECTED',
        'CANCELLED',
        'CLOSED'
    ));

-- Improve dashboard query performance
CREATE INDEX events_organizer_idx
    ON events(organizer_id);

CREATE INDEX events_review_queue_idx
    ON events(status, submitted_at);