import os
import sys

sys.path.insert(0, os.getcwd())

from app.web_server import app
from fastapi.testclient import TestClient

c = TestClient(app)
urls = [
    '/sw.js', '/manifest.json', '/icon-192.png', '/icons/icon-192.png',
    '/static/js/schemas/pedagogical-schemas.js', '/', '/novo_plano',
    '/api/health', '/static/js/services/ai-bootstrap.js',
]
for u in urls:
    r = c.get(u)
    ct = r.headers.get('content-type', '?')
    print('%s  %-34s %s' % (r.status_code, ct[:34], u))

r = c.get('/../web_server.py')
print('traversal /../web_server.py ->', r.status_code, r.headers.get('content-type', '')[:30])
r = c.get('/..%2Fweb_server.py')
print('traversal encoded ->', r.status_code, r.headers.get('content-type', '')[:30])
r = c.get('/icons/../app.jsx')
print('traversal /icons/../app.jsx ->', r.status_code, r.headers.get('content-type', '')[:30])
