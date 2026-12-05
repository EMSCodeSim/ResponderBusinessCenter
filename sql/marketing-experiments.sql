CREATE TABLE IF NOT EXISTS marketing_experiments (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 title text NOT NULL CHECK(length(title) BETWEEN 1 AND 120),
 site text NOT NULL CHECK(site IN ('emscodesim','fireopssim','responderroadmap')),
 days integer NOT NULL CHECK(days IN (7,14,30)),
 agent text NOT NULL CHECK(agent IN ('GPT','Muse','GPT + Muse','Owner')),
 action text NOT NULL CHECK(length(action) BETWEEN 1 AND 2000),
 starts_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
