r"""End-to-end check for /api/v1/diagrams: CRUD, validation, and owner-only access.

Run against a backend started on an EMPTY data dir (the first signup becomes admin):

    # from backend/
    DATA_DIR=$(mktemp -d) FLOWLES_SECRET_KEY=test VECTOR_DB=pgvector USE_SLIM_DOCKER=true \
        .venv/Scripts/python -m uvicorn flowles.main:app --port 8099
    # from the repo root
    python backend/tests/diagrams_api_check.py http://127.0.0.1:8099
"""
import json
import sys
import urllib.error
import urllib.request

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8099'


def req(method, path, token=None, body=None):
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(BASE + path, data=data, method=method)
    r.add_header('Content-Type', 'application/json')
    if token:
        r.add_header('Authorization', f'Bearer {token}')
    try:
        with urllib.request.urlopen(r, timeout=20) as resp:
            return resp.status, json.loads(resp.read() or b'null')
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b'null')


def signup(name, email):
    s, d = req('POST', '/api/v1/auths/signup', body={'name': name, 'email': email, 'password': 'Test-pass-123!'})
    assert s == 200, (s, d)
    return d['token'], d['role'], d['id']


tok_a, role_a, _ = signup('Alice', 'alice@example.test')  # first user -> admin
tok_b, role_b, id_b = signup('Bob', 'bob@example.test')
assert role_b == 'pending'
s, d = req('GET', '/api/v1/diagrams/', tok_b)
assert s == 401, ('pending user must be blocked', s, d)
s, d = req('POST', f'/api/v1/users/{id_b}/update', tok_a, {'role': 'user'})
assert s == 200, (s, d)
print('roles', role_a, 'pending -> user')

xml = '<?xml version="1.0"?><bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"/>'
s, d = req('POST', '/api/v1/diagrams/create', tok_b, {
    'id': 'test-diagram-0001', 'title': 'Cuti', 'content': 'Karyawan mengajukan cuti', 'team_id': 'team-x',
    'xml': xml, 'process': {'processName': 'Cuti', 'elements': [], 'flows': []}, 'elements_count': 3,
})
assert s == 200 and d['id'] == 'test-diagram-0001' and d['xml'] == xml, (s, d)

s, d = req('POST', '/api/v1/diagrams/create', tok_b, {'id': 'test-diagram-0001', 'title': 'dup'})
assert s == 409, (s, d)

s, d = req('GET', '/api/v1/diagrams/', tok_b)
assert s == 200 and len(d) == 1 and 'xml' not in d[0] and d[0]['has_diagram'] is True, (s, d)

s, d = req('POST', '/api/v1/diagrams/test-diagram-0001/update', tok_b, {'folder_id': 'f1', 'deleted_at': 123})
assert s == 200 and d['folder_id'] == 'f1' and d['deleted_at'] == 123 and d['xml'] == xml, (s, d)
s, d = req('POST', '/api/v1/diagrams/test-diagram-0001/update', tok_b, {'folder_id': None, 'deleted_at': None, 'title': None})
assert s == 200 and d['folder_id'] is None and d['deleted_at'] is None and d['title'] == 'Cuti', (s, d)

s, d = req('POST', '/api/v1/diagrams/test-diagram-0001/update', tok_b, {'status': 'bogus'})
assert s == 422, (s, d)

# Ownership: other user (even admin) cannot read, update or delete.
for method, path, body in [
    ('GET', '/api/v1/diagrams/test-diagram-0001', None),
    ('POST', '/api/v1/diagrams/test-diagram-0001/update', {'title': 'hacked'}),
    ('DELETE', '/api/v1/diagrams/test-diagram-0001/delete', None),
]:
    s, d = req(method, path, tok_a, body)
    assert s == 404, (method, s, d)
s, d = req('GET', '/api/v1/diagrams/', tok_a)
assert s == 200 and d == [], (s, d)
s, d = req('GET', '/api/v1/diagrams/', None)
assert s in (401, 403), (s, d)

s, d = req('DELETE', '/api/v1/diagrams/test-diagram-0001/delete', tok_b)
assert s == 200 and d is True, (s, d)
s, d = req('GET', '/api/v1/diagrams/test-diagram-0001', tok_b)
assert s == 404, (s, d)

print('ALL DIAGRAM API CHECKS PASSED')
