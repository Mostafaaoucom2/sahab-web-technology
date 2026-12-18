#!/usr/bin/env python3
"""Push the built site (no build scripts) to GitHub Pages repo.
Usage: python3 build/deploy.py   # token in /tmp/ghtok
"""
import base64, json, os, shutil, sys, urllib.request, urllib.error
OWNER, REPO = 'Mostafaaoucom2', 'sahab-web-technology'
SRC = '/downloads/sahab-site'
STAGE = '/downloads/sahab-deploy'
SKIP_TOP = {'build', 'concepts', 'node_modules', '.git', 'data', 'db'}
TOK = open('/tmp/ghtok').read().strip()
API = f'https://api.github.com/repos/{OWNER}/{REPO}'
H = {'Authorization': 'Bearer ' + TOK, 'Accept': 'application/vnd.github+json',
     'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'sahab-deploy',
     'Content-Type': 'application/json'}
def req(m, p, b=None):
    r = urllib.request.Request(API + p, method=m,
        data=json.dumps(b).encode() if b is not None else None, headers=H)
    with urllib.request.urlopen(r, timeout=60) as resp:
        return json.load(resp)
# pre-deploy gate: a real browser checks every page before anything is pushed
import subprocess
if os.environ.get('SKIP_CHECK') != '1':
    r = subprocess.run(['node', os.path.join(SRC, 'build', 'predeploy.mjs')], cwd=SRC)
    if r.returncode != 0:
        print('pre-deploy checks FAILED — nothing was pushed')
        sys.exit(1)

if os.path.isdir(STAGE):
    shutil.rmtree(STAGE)
shutil.copytree(SRC, STAGE, ignore=shutil.ignore_patterns('*.zip', *SKIP_TOP))
# never publish local-only previews / font experiments
for name in os.listdir(STAGE):
    if name.startswith('_'):
        target = os.path.join(STAGE, name)
        shutil.rmtree(target) if os.path.isdir(target) else os.remove(target)
open(os.path.join(STAGE, '.nojekyll'), 'w').close()
# keep the generator and its data in the repo: the sandbox is not a backup
SRCB = os.path.join(STAGE, '_src')
os.makedirs(SRCB, exist_ok=True)
for sub in ('build', 'data', 'db'):
    s = os.path.join(SRC, sub)
    d = os.path.join(SRCB, sub)
    shutil.copytree(s, d, ignore=shutil.ignore_patterns('node_modules', '__pycache__', '*.pyc'))
    for f in list(os.listdir(d)):
        if f.startswith('_'):  # local-only previews
            p2 = os.path.join(d, f)
            shutil.rmtree(p2) if os.path.isdir(p2) else os.remove(p2)
entries = []
for dp, dn, fn in os.walk(STAGE):
    for f in sorted(fn):
        full = os.path.join(dp, f)
        rel = os.path.relpath(full, STAGE).replace(os.sep, '/')
        b = req('POST', '/git/blobs',
                {'content': base64.b64encode(open(full, 'rb').read()).decode(), 'encoding': 'base64'})
        entries.append({'path': rel, 'mode': '100644', 'type': 'blob', 'sha': b['sha']})
tree = req('POST', '/git/trees', {'tree': entries})
head = req('GET', '/git/ref/heads/main')['object']['sha']
msg = sys.argv[1] if len(sys.argv) > 1 else 'Update site'
commit = req('POST', '/git/commits', {'message': msg, 'tree': tree['sha'], 'parents': [head]})
req('PATCH', '/git/refs/heads/main', {'sha': commit['sha'], 'force': True})
print('pushed', len(entries), 'files ->', commit['sha'][:10])
print('site: https://mostafaaoucom2.github.io/sahab-web-technology/')
