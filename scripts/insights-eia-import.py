from pathlib import Path
import sys,datetime,json,hashlib
sys.path.insert(0,sys.argv[3]);import xlrd
source=Path(sys.argv[1]);target=Path(sys.argv[2]);w=xlrd.open_workbook(source);s=w.sheet_by_index(1);now=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).date();rows=[]
for i in range(s.nrows):
 a=s.row_values(i)
 if len(a)>1 and s.cell_type(i,0)==xlrd.XL_CELL_DATE and isinstance(a[1],(int,float)) and a[1]>0:
  d=xlrd.xldate_as_datetime(a[0],w.datemode).date()
  if 0<=(now-d).days<=120:rows.append({'day':d.isoformat(),'price':a[1]})
if not rows:raise ValueError('no_valid_observations')
p={'provider':'EIA','series':'RWTC','unit':'USD/barrel','source':'https://www.eia.gov/dnav/pet/hist/RWTCd.htm','retrievedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'points':rows}
target.write_text(json.dumps(p),encoding='utf8')
