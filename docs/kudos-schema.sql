-- WorkSphere: Kudos table (additive schema, no existing tables modified)
CREATE TABLE IF NOT EXISTS kudos (
    id           BIGSERIAL PRIMARY KEY,
    task_id      BIGINT NOT NULL UNIQUE REFERENCES tasks(id),
    sender_id    BIGINT NOT NULL REFERENCES users(id),
    recipient_id BIGINT NOT NULL REFERENCES users(id),
    message      VARCHAR(200) NOT NULL,
    created_at   TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_kudos_recipient_id ON kudos(recipient_id);
CREATE INDEX IF NOT EXISTS idx_kudos_sender_id ON kudos(sender_id);

