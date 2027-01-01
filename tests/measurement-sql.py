"""In-memory fixture checks. No Neon credentials, network, or production rows.
The Roadmap queries run verbatim; the reporting query's PostgreSQL-only
VALUES alias, casts, and interval are translated to equivalent SQLite syntax.
This checks aggregation semantics, not PostgreSQL migration execution.
"""
import sqlite3,re
from pathlib import Path
base=Path(__file__).resolve().parents[2]
db=sqlite3.connect(':memory:')
db.executescript('''
CREATE TABLE "Department"(id TEXT,"createdAt" TEXT,"acquisitionSource" TEXT);
CREATE TABLE "AuditLog"("departmentId" TEXT,"timestamp" TEXT,action TEXT,"entityType" TEXT);
CREATE TABLE "TrainingClass"("departmentId" TEXT,"instructorApprovedAt" TEXT,status TEXT);
''')
def reports():
    return [db.execute((base/'ResponderRoadmap/scripts'/name).read_text()).fetchall() for name in ['starter-kit-conversions.sql','ems-ce-planner-conversions.sql']]
assert reports()==[[(0,0,None)],[(0,0,None)]]
db.executemany('INSERT INTO "Department" VALUES (?,?,?)',[
    ('kit-1','2027-01-01','starter-kit-2027'),('kit-2','2027-01-01','starter-kit-2027'),
    ('planner-1','2027-01-01','ems-ce-planner-2027'),('planner-2','2027-01-01','ems-ce-planner-2027'),
    ('planner-3','2027-01-01','ems-ce-planner-2027'),('unattributed','2027-01-01',None)])
db.executemany('INSERT INTO "AuditLog" VALUES (?,?,?,?)',[
    ('kit-1','2027-01-02','training_sheet.instructor_approved','TrainingClass'),
    ('kit-1','2027-01-03','training_sheet.instructor_approval_repaired','TrainingClass'),
    ('kit-2','2026-12-31','training_sheet.instructor_approved','TrainingClass'),
    ('planner-2','2027-01-02','training_sheet.instructor_approved','Other'),
    ('unattributed','2027-01-02','training_sheet.instructor_approved','TrainingClass')])
db.executemany('INSERT INTO "TrainingClass" VALUES (?,?,?)',[
    ('kit-1','2027-01-04','COMPLETE'),('planner-1','2027-01-02','COMPLETE'),('planner-2','2027-01-02','DRAFT')])
assert reports()==[[(2,1,50.0)],[(3,1,33.33)]]
print('PASS: two exact read-only conversion reports; empty denominators, attribution, duplicate approvals, fallback, rounding, pre-registration exclusion.')
db.executescript('CREATE TABLE analytics_events(id INTEGER PRIMARY KEY,site TEXT,event_name TEXT,page_path TEXT,event_detail TEXT,occurred_at TEXT);')
kit='/2027-department-training-starter-kit'
planner='/2027-ems-continuing-education-planner'
for site,path,actions in [
 ('fireopssim',kit+'.html',[('page_view','classified_page_view'),('page_view',None),('download_click','starter_kit_download'),('roadmap_referral','department_referral'),('download_click',None)]),
 ('emscodesim',planner+'/',[('page_view','classified_page_view'),('download_click','ce_planner_export'),('download_click','app_store_ios'),('download_click','app_store_android'),('roadmap_referral','department_referral'),('roadmap_referral','general_roadmap_referral')]),
 ('responderroadmap','/',[('download_click','app_store_android')]),
 ('fireopssim','/not-the-kit',[('download_click','file_download')]),
 ('emscodesim',planner+'.html/',[('page_view','classified_page_view')])]:
    db.executemany("INSERT INTO analytics_events(site,event_name,page_path,event_detail,occurred_at) VALUES (?,?,?,?,'2027-01-02')",[(site,event,path,detail) for event,detail in actions])
source=(base/'ResponderBusinessCenter/app/api/stats/route.ts').read_text()
sql=re.search(r'sql`(WITH resources AS .*?)`',source,re.S).group(1)
sql=sql.replace("WITH resources AS (SELECT * FROM (VALUES ","WITH resources(site,code,path) AS (VALUES ").replace(") AS r(site,code,path))",")").replace('::int','').replace("now()- (${days}::int*interval '1 day')","'2027-01-01'")
# Cast removal above also affects the days parameter.
sql=sql.replace("now()- (${days}*interval '1 day')","'2027-01-01'")
db.row_factory=sqlite3.Row
rows={row['code']:dict(row) for row in db.execute(sql)}
assert rows['starter-kit-2027']==dict(code='starter-kit-2027',views=2,referrals=1,classified_views=1,kit_downloads=1,planner_exports=0,ios_clicks=0,android_clicks=0,department_referrals=1,general_referrals=0,legacy_clicks=1),rows
assert rows['ems-ce-planner-2027']==dict(code='ems-ce-planner-2027',views=2,referrals=2,classified_views=2,kit_downloads=0,planner_exports=1,ios_clicks=1,android_clicks=1,department_referrals=1,general_referrals=1,legacy_clicks=0),rows
db.execute("DELETE FROM analytics_events")
assert all(row['views']==0 and row['classified_views']==0 for row in db.execute(sql))
print('PASS: resource aggregation separates action categories, legacy clicks, path variants and empty coverage; fixture-only SQLite.')
