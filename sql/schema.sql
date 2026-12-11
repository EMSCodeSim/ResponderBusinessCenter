-- Use a separate Neon database, not a training records database.
CREATE TABLE IF NOT EXISTS analytics_events (
 id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 site TEXT NOT NULL CHECK (site IN ('emscodesim','fireopssim','responderroadmap')),
 event_name TEXT NOT NULL CHECK (event_name IN ('page_view','download_click','roadmap_referral')),
 page_path TEXT NOT NULL,
 referrer_host TEXT,
 campaign_source TEXT,
 session_id TEXT NOT NULL,
 visitor_id TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS analytics_events_time_idx ON analytics_events (occurred_at DESC);
CREATE INDEX IF NOT EXISTS analytics_events_site_time_idx ON analytics_events (site, occurred_at DESC);

-- Separate engagement events preserve existing traffic counts.
CREATE TABLE IF NOT EXISTS analytics_engagement (event_id uuid PRIMARY KEY, occurred_at timestamptz NOT NULL DEFAULT now(), site text NOT NULL CHECK (site IN ('emscodesim','fireopssim','responderroadmap')), page_path text NOT NULL, session_id text NOT NULL, seconds integer NOT NULL CHECK (seconds BETWEEN 1 AND 15));
CREATE INDEX IF NOT EXISTS analytics_engagement_time_idx ON analytics_engagement (occurred_at DESC,site);
