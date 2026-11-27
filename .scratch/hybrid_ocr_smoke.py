# Scratch: (1) backend hybrid BM25+vector on real Chroma, (2) Tesseract ind+eng TSV on rendered text.
import asyncio, os, subprocess, sys
here = os.path.dirname(os.path.abspath(__file__))
os.environ["VECTOR_DB"] = "chroma"
os.environ["CHROMA_DATA_PATH"] = os.path.join(here, "chroma-data")
os.environ["CHROMA_HTTP_HOST"] = ""
os.environ["USE_SLIM_DOCKER"] = "false"
os.environ["DATABASE_URL"] = "sqlite:///" + os.path.join(here, "smoke.db").replace(chr(92), "/")
sys.path.insert(0, os.path.abspath(os.path.join(here, "..", "backend")))
from flowles.retrieval.vector.dbs.chroma import ChromaClient
from flowles.retrieval import utils as ru

DOCS = [
    {"id": "a", "text": "Pemohon mengisi formulir permohonan", "vector": [1.0, 0.0, 0.0], "metadata": {"source": "sop-1"}},
    {"id": "b", "text": "Kepala unit menandatangani surat izin", "vector": [0.0, 1.0, 0.0], "metadata": {"source": "sop-2"}},
    {"id": "c", "text": "Arsip dokumen disimpan selama lima tahun", "vector": [0.0, 0.0, 1.0], "metadata": {"source": "sop-3"}},
]

async def hybrid_check():
    c = ChromaClient()
    name = "smoke_hybrid"
    if c.has_collection(name):
        c.delete_collection(name)
    c.insert(name, DOCS)
    coll = c.get(name)
    by_text = {d["text"]: d["vector"] for d in DOCS}
    async def embed(q, prefix=None, user=None):
        if isinstance(q, list):  # document texts -> one vector per text
            return [by_text.get(t, [0.0, 0.0, 0.0]) for t in q]
        return [0.95, 0.05, 0.0]  # query vector closest to doc "a" (dense signal)
    res = await ru.query_doc_with_hybrid_search(
        collection_name=name, collection_result=coll, query="surat izin kepala",
        embedding_function=embed, k=3, reranking_function=None, k_reranker=3,
        r=0.0, hybrid_bm25_weight=0.5, native_hybrid_search=False,
    )
    docs = res.get("documents", [[]])[0]
    print("hybrid documents:", docs)
    assert docs, "hybrid returned nothing"
    assert any("izin" in d for d in docs), "BM25 lexical match missing"
    print("HYBRID SMOKE OK")

def ocr_check():
    from PIL import Image, ImageDraw, ImageFont
    img = Image.new("RGB", (1400, 160), "white")
    font = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 48)
    ImageDraw.Draw(img).text((20, 40), "Kepala unit menandatangani surat izin", fill="black", font=font)
    buf = os.path.join(here, "ocr-sample.png"); img.save(buf)
    with open(buf, "rb") as f:
        out = subprocess.run(["tesseract", "stdin", "stdout", "-l", "ind+eng", "tsv"],
                             input=f.read(), capture_output=True, timeout=30)
    words = [l.split("\t")[11] for l in out.stdout.decode("utf-8", "replace").splitlines()[1:]
             if len(l.split("\t")) > 11 and l.split("\t")[11].strip() and float(l.split("\t")[10]) > 0]
    print("ocr words:", words)
    assert any("menandatangani" in w.lower() or "izin" in w.lower() for w in words), "OCR missed text"
    print("OCR SMOKE OK")

asyncio.run(hybrid_check())
ocr_check()
