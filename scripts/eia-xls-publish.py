"""Run the established official XLS parser; publish authenticated observations."""
from pathlib import Path
import datetime,json,os,re,subprocess,sys,tempfile,urllib.request,urllib.error,hmac,hashlib
# Production Pages origin: the same deployed application, without the custom
# domain's interactive browser challenge. Ingestion still requires its HMAC.
ORIGIN='https://ontongdaejeongasstation.pages.dev'
AGENT='DaejeonGasMap-OfficialDataSync/1.0 (+https://daejeongasmap.kr/sources/)'
def get(url,limit=2000000):
 try:
  with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':AGENT,'Accept':'application/json,text/html,*/*'}),timeout=30) as response:
   data=response.read(limit+1)
   if len(data)>limit:raise RuntimeError('response_too_large')
   return data
 except urllib.error.HTTPError as error:
  print('HTTP source error:',error.code,'server:',error.headers.get('Server'),'challenge:',error.headers.get('cf-mitigated'))
  raise
def main():
 now=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9)))
 meta=json.loads(get(ORIGIN+'/api/insights').decode())['oil']['internationalSource']
 if os.environ.get('EIA_FORCE_VERIFY')!='true':
  next_day=meta.get('nextReleaseDay')
  if next_day and now.date()<datetime.date.fromisoformat(next_day)+datetime.timedelta(days=1):
   print('Not due: official publication schedule');return
  retrieved=meta.get('retrievedAt')
  if retrieved and datetime.datetime.fromisoformat(retrieved.replace('Z','+00:00')).astimezone(now.tzinfo).date()>=now.date():
   print('Already collected today');return
 secret=os.environ.get('EIA_PUBLISH_SECRET')
 if not secret:raise RuntimeError('publish_secret_missing')
 with tempfile.TemporaryDirectory() as folder:
  xls=Path(folder)/'RWTCd.xls';output=Path(folder)/'parsed.json'
  blob=get('https://www.eia.gov/dnav/pet/hist_xls/RWTCd.xls')
  if blob[:8]!=bytes.fromhex('d0cf11e0a1b11ae1'):raise RuntimeError('invalid_xls')
  xls.write_bytes(blob)
  subprocess.run([sys.executable,str(Path(__file__).with_name('insights-eia-import.py')),str(xls),str(output),folder],check=True)
  p=json.loads(output.read_text());p['publicationDay']=None;p['nextReleaseDay']=None
  try:
   page=re.sub('<[^>]+>',' ',get('https://www.eia.gov/dnav/pet/hist/RWTCd.htm').decode(errors='replace'))
   for label,key in [('Release Date','publicationDay'),('Next Release Date','nextReleaseDay')]:
    match=re.search(label+r':\s*(\d{2})/(\d{2})/(\d{4})',page)
    if match:p[key]=f'{match[3]}-{match[1]}-{match[2]}'
  except Exception:pass  # Preserve the established explicit-unavailable policy.
  body=json.dumps(p,separators=(',',':')).encode();stamp=str(int(datetime.datetime.now(datetime.timezone.utc).timestamp()*1000));signature=hmac.new(secret.encode(),stamp.encode()+b'.'+body,hashlib.sha256).hexdigest()
  request=urllib.request.Request(ORIGIN+'/internal/eia-sync',data=body,method='POST',headers={'Content-Type':'application/json','User-Agent':AGENT,'X-Publish-Time':stamp,'X-Publish-Signature':signature})
  with urllib.request.urlopen(request,timeout=30) as response:result=json.load(response)
  print(json.dumps(result))
if __name__=='__main__':main()
