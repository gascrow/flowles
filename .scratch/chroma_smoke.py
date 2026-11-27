# Scratch smoke test: real flowles ChromaClient, insert + search with explicit vectors.
import os, sys, tempfile
os.environ["VECTOR_DB"] = "chroma"
os.environ["CHROMA_DATA_PATH"] = os.path.abspath(os.path.join(os.path.dirname(__file__), "chroma-data"))
os.environ["CHROMA_HTTP_HOST"] = ""
os.environ["USE_SLIM_DOCKER"] = "false"
os.environ["DATABASE_URL"] = "sqlite:///" + os.path.abspath(os.path.join(os.path.dirname(__file__), "smoke.db")).replace(chr(92), "/")
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backend")))
from flowles.retrieval.vector.dbs.chroma import ChromaClient

c = ChromaClient()
name = "smoke_sop"
if c.has_collection(name):
    c.delete_collection(name)
items = [
    {"id": "a", "text": "Pemohon mengisi formulir permohonan", "vector": [1.0, 0.0, 0.0], "metadata": {"source": "sop-1"}},
    {"id": "b", "text": "Kepala unit menandatangani surat izin", "vector": [0.0, 1.0, 0.0], "metadata": {"source": "sop-2"}},
    {"id": "c", "text": "Arsip dokumen disimpan selama lima tahun", "vector": [0.0, 0.0, 1.0], "metadata": {"source": "sop-3"}},
]
c.insert(name, items)
res = c.search(name, vectors=[[0.9, 0.1, 0.0]], limit=2)
ids = res.ids[0] if res and res.ids else []
print("has_collection:", c.has_collection(name))
print("top2 ids:", ids)
assert ids and ids[0] == "a", f"expected 'a' first, got {ids}"
print("CHROMA SMOKE OK")
