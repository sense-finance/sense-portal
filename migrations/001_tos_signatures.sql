CREATE TABLE IF NOT EXISTS tos_signatures (
    account TEXT NOT NULL,
    signature TEXT NOT NULL,
    timestamp TIMESTAMPTZ default current_timestamp,
    PRIMARY KEY (account, signature, timestamp)
);