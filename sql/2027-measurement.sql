-- Apply to the Business Center analytics database ONLY; never to Roadmap.
-- Existing rows keep NULL, since legacy combined clicks cannot be reconstructed.
ALTER TABLE public.analytics_events ADD COLUMN IF NOT EXISTS event_detail text
CHECK (event_detail IN ('classified_page_view','file_download','starter_kit_download','ce_planner_export',
'app_store_ios','app_store_android','department_referral','general_roadmap_referral'));
