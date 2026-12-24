"""Exercise the resource attribution query with fictional, local rows."""
from pathlib import Path
import sqlite3, re
source=(Path(__file__).resolve().parents[1]/'app/api/stats/route.ts').read_text()
sql=re.search(r'sql`(WITH resources AS .*?)`',source,re.S).group(1)
sql=sql.replace("WITH resources AS (SELECT * FROM (VALUES ","WITH resources(site,code,path) AS (VALUES ").replace(") AS r(site,code,path))",")").replace('::int','').replace("now()- (${days}*interval '1 day')","'2027-01-01'")
db=sqlite3.connect(':memory:')
db.row_factory=sqlite3.Row
db.execute('CREATE TABLE analytics_events(id INTEGER PRIMARY KEY,site TEXT,event_name TEXT,page_path TEXT,event_detail TEXT,occurred_at TEXT)')
def record(site,event,path,detail,date='2027-01-02'):
    db.execute('INSERT INTO analytics_events(site,event_name,page_path,event_detail,occurred_at) VALUES(?,?,?,?,?)',(site,event,path,detail,date))
for path in ['/ems-progress-tracker.html','/ems-progress-tracker','/ems-skill-tracker/']:
    record('emscodesim','page_view',path,'classified_page_view')
    record('emscodesim','roadmap_referral',path,'general_roadmap_referral')
record('emscodesim','roadmap_referral','/other-page','general_roadmap_referral')
record('fireopssim','roadmap_referral','/ems-progress-tracker.html','general_roadmap_referral')
record('emscodesim','roadmap_referral','/ems-progress-tracker.html','general_roadmap_referral','2026-12-30')
record('emscodesim','roadmap_referral','/ems-progress-tracker.html',None)
rows={r['code']:dict(r) for r in db.execute(sql)}
assert rows['personal-skill-tracker']['general_referrals']==3, rows
assert rows['personal-skill-tracker']['views']==3, rows
assert rows['personal-skill-tracker']['legacy_clicks']==1, rows
assert rows['starter-kit-2027']['views']==rows['ems-ce-planner-2027']['views']==0
db.execute('DELETE FROM analytics_events')
assert all(r['views']==0 and r['general_referrals']==0 for r in db.execute(sql))
print('PASS: tracker path variants, site and period filtering, legacy separation and empty data.')
