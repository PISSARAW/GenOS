#!/usr/bin/env python3
import json, hashlib, zipfile, pathlib, sys
root=pathlib.Path(__file__).resolve().parent
run=root/sys.argv[1]; out=pathlib.Path(sys.argv[2]).resolve()
marker=json.loads((run/'checkpoint.json').read_text()); d=run/marker['dir']; state=d/'state.json'; db=d/'genos.sqlite'
for f,key in [(state,'stateSha256'),(db,'dbSha256')]:
 assert hashlib.sha256(f.read_bytes()).hexdigest()==marker[key], f
r=json.loads(state.read_text()); n=marker['round']; assert r['A']['round']==r['B']['round']==n and len(r['A']['metrics'])==len(r['B']['metrics'])==n
assert r['protocol']['genosSession']==marker['genosSession']; assert r['protocol']['mode']=='live local inference'
with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED) as z:
 for f in [*root.glob('*.cjs'),*root.glob('*.sh'),root/'bundle.py',root/'README.md',root/'dashboard-template.html']:
  if f.is_file():z.write(f, pathlib.Path('twin-societies')/f.name)
 base=pathlib.Path('twin-societies')/run.name
 for f in [run/'checkpoint.json',state,db]:z.write(f,base/f.relative_to(run))
 z.writestr(str(base/'state.json'),state.read_text());z.writestr(str(base/'A.jsonl'),'\n'.join(json.dumps(x,ensure_ascii=False) for x in r['A']['history'])+'\n');z.writestr(str(base/'B.jsonl'),'\n'.join(json.dumps(x,ensure_ascii=False) for x in r['B']['history'])+'\n')
 if (run/'genos-receipts.json').exists() and json.loads((run/'state.json').read_text())['A']['round']==n: z.write(run/'genos-receipts.json',base/'genos-receipts.json')
 z.writestr(str(base/'bundle-info.json'),json.dumps({'round':n,'status':r['status'],'genosSession':marker['genosSession'],'stateSha256':marker['stateSha256'],'dbSha256':marker['dbSha256']},indent=2))
with zipfile.ZipFile(out) as z: assert z.testzip() is None
print(f'Checkpoint {n}: {r["status"]}, {out.stat().st_size} bytes, session {marker["genosSession"]}')
