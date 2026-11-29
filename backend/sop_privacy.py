"""Local SOP text redaction. The command reads and writes JSON through pipes."""

import json
import os
import re
import sys
import unicodedata
from pathlib import Path

MAX_CHARACTERS = 3_000_000
# spaCy reads long documents in paragraph batches of about this size to bound memory.
BATCH_CHARACTERS = 50_000
ALIASES = {'ORG': 'Perusahaan', 'PER': 'Orang'}
# Generic SOP role/unit names that must NOT be redacted even when preceded by a preposition.
# ponytail: extend list when new false-positives surface in SOP samples.
GENERIC_ROLES = {
    # original entries
    'tim pengadaan', 'tim keuangan', 'bagian pengadaan', 'bagian keuangan',
    'manajer hr', 'tim hr', 'direktur', 'kepala bagian', 'staf administrasi',
    # added: common Indonesian government / corporate SOP roles
    'kepala', 'staf', 'petugas', 'manajer', 'kabid', 'kasi', 'kasie', 'kabag',
    'kepala dinas', 'kepala seksi', 'kepala bagian', 'kepala bidang',
    'kepala unit', 'kepala divisi', 'kepala departemen', 'kepala biro',
    'staf finance', 'staf it', 'staf hrd', 'staf hr',
    'petugas loket', 'petugas administrasi', 'petugas verifikasi',
    'pemohon', 'pengaju', 'pengguna', 'pelaksana',
    'tim teknis', 'tim audit', 'tim review', 'tim verifikasi',
    'divisi keuangan', 'divisi it', 'divisi hrd', 'divisi pengadaan',
}
# A mention that starts with a position or unit word is a role in the SOP ("Kepala Bagian Umum",
# "Sekretaris Daerah", "Subbagian Kepegawaian"), not a person or company name: keep it, the diagram needs it.
ROLE_HEADS = {
    'kepala', 'kasubbag', 'kasubag', 'kabag', 'kabid', 'kasi', 'kasie', 'sekretaris', 'sekda', 'wakil', 'ketua',
    'direktur', 'manajer', 'manager', 'supervisor', 'koordinator', 'staf', 'staff', 'petugas', 'pegawai', 'pejabat',
    'bendahara', 'pengurus', 'operator', 'admin', 'administrator', 'plt', 'plh', 'bagian', 'subbagian', 'sub',
    'bidang', 'seksi', 'divisi', 'departemen', 'unit', 'tim', 'biro', 'dinas', 'badan', 'kantor', 'sekretariat',
    'inspektorat', 'pemohon', 'pengaju', 'pelaksana', 'verifikator', 'auditor', 'atasan', 'pimpinan', 'hrd', 'hr',
    # document and system words that start SOP titles and steps ("SOP Instalasi …", "Aplikasi Kepegawaian")
    'sop', 'standar', 'prosedur', 'formulir', 'form', 'surat', 'aplikasi', 'sistem', 'dokumen', 'laporan', 'berkas',
    # regional office positions and their usual short forms ("Sekdis", "Kadis", "Kasubbid")
    'sekdis', 'kadis', 'kasubbid', 'kasubid', 'kasubbag', 'subbag', 'subbid', 'kabag', 'kasie', 'camat', 'lurah',
    'pengguna', 'kuasa', 'gubernur', 'bupati', 'walikota', 'wali', 'ppk', 'pptk', 'kpa', 'bendaharawan', 'sekretariat',
    # section labels and form fields of SOP covers and flow tables, often printed in capitals
    'pengertian', 'definisi', 'tujuan', 'kebijakan', 'lampiran', 'pihak', 'ruang', 'referensi', 'dasar',
    'keterangan', 'mutu', 'aktivitas', 'aktifitas', 'alur', 'diagram', 'flow', 'flowchart', 'bagan', 'nomor', 'no',
    'tanggal', 'terbit', 'revisi', 'halaman', 'ditetapkan', 'disahkan', 'blanko', 'blangko', 'ringkasan',
    'salinan', 'nota', 'format', 'daftar', 'kartu', 'akte', 'akta', 'kelengkapan', 'persyaratan', 'waktu', 'output',
}
# A real name does not start or end with a conjunction or preposition; such a span is a broken heading
# ("HORTIKULTURA DAN").
DERIVED_WORD = re.compile(r'(?:pe[mnr]?|peng|peny|per|ke)[a-z]{3,}an|(?:mem|men|meng|meny)[a-z]{3,}|[a-z]{4,}kan')
PUBLIC_WORDS = {
    'provinsi', 'prov', 'kabupaten', 'kab', 'kota', 'kecamatan', 'kelurahan', 'desa', 'regional', 'dprd',
    'legislatif', 'kementerian', 'kemenkeu', 'pemda', 'pemprov', 'pemkab', 'pemkot', 'bappeda', 'bakeuda', 'bkd', 'bkn',
    'bpkad', 'bpkp', 'inspektorat', 'taspen', 'askes', 'bpjs',
}
EDGE_WORDS = {'dan', 'atau', 'yang', 'di', 'ke', 'dari', 'untuk', 'dengan', 'oleh', 'pada', 'serta', 'melalui'}


def _is_role(name: str) -> bool:
    return name in GENERIC_ROLES or (name.split(' ', 1)[0] in ROLE_HEADS)


def _lowercase_words(text: str) -> set[str]:
    """Words the text also writes in lower case: ordinary vocabulary, not names."""
    return set(re.findall(r'(?<!\w)[a-zà-öø-ÿ]+(?!\w)', text))


def _not_a_name(mention: str, name: str, vocabulary: set[str], text: str | None = None, capitalised: set[str] | None = None) -> bool:
    """Detections that are not personal data: acronyms, broken spans and ordinary words in capitals.

    The local model reads capitalised SOP headings ("PROTOKOLER PENERIMAAN TAMU", "KENAIKAN GAJI BERKALA") and
    office acronyms (SPM, PNS, DP3) as names. Masking them hides the procedure from the model, and every
    lower-case use of the word ("tamu datang") would be masked with it.
    """
    words = name.split()
    if not words or words[0] in EDGE_WORDS or words[-1] in EDGE_WORDS:
        return True
    # A public body or a region: government offices and place names are not personal data.
    if any(w.strip('.,;:()') in PUBLIC_WORDS for w in words):
        return True
    if text is not None and re.search(r'(?i)\b(?:provinsi|prov\.?|kabupaten|kab\.?|kota|kecamatan)\s+' + r'\s+'.join(map(re.escape, words)) + r'(?!\w)', text):
        return True
    # Office acronyms: capitalised tokens with a digit, at most three letters, or barely any vowels.
    tokens = [t.strip('.,;:()') for t in mention.split()]
    if all(_is_acronym(t) for t in tokens):
        return True
    # Every word also appears in lower case elsewhere, or is built like an Indonesian derived word
    # (pe(N)-…-an, ke-…-an, me(N)-…, …-kan): ordinary vocabulary, which names rarely are.
    parts = [p for w in words for p in w.strip('.,;:()&-').split('-')]
    known = vocabulary | (capitalised if capitalised is not None and mention.strip().isupper() else set())
    return all(p and (p in known or DERIVED_WORD.fullmatch(p)) for p in parts)


def _is_acronym(token: str) -> bool:
    if not token or not token.isupper() or not re.fullmatch(r'[A-Z0-9-]+', token):
        return False
    letters = re.sub(r'[^A-Z]', '', token)
    return bool(re.search(r'\d', token)) or len(letters) <= 3 or len(re.findall(r'[AEIOU]', letters)) <= 1


ALIAS_PATTERN = re.compile(r'\b(?:perusahaan|klien|vendor|orang) (?:[a-z]|\d+)\b', re.IGNORECASE)
NAME_WORD = r'[A-ZÀ-ÖØ-Þ][\w&-]*'
# shortcut: these context patterns cover common company mentions, calibrate them on SOP samples before widening.
COMPANY_PATTERN = re.compile(
    rf'\b(?P<legal>(?i:PT|CV)\.?[ \t]+{NAME_WORD}(?:[ \t]+{NAME_WORD}){{0,5}})'
    rf'|\b(?i:ke|dari|oleh|dengan|menghubungi|perusahaan|vendor|klien)[ \t]+'
    rf'(?P<context>{NAME_WORD}(?:[ \t]+{NAME_WORD}){{1,4}})'
)
IDENTIFIERS = {
    'EMAIL': r'(?<![\w.+-])[\w.+-]+@[\w-]+(?:\.[\w-]+)+',
    'URL': r'(?:https?://|www\.)[^\s<>"\]]*[^\s<>"\].,;:!?)]',
    'NIK': r'(?<!\d)\d(?:[ \t.-]?\d){15}(?![ \t.-]?\d)',
    # Civil servant number (18 digits, often printed 8-6-1-3), right after its label.
    'NIP': r'\bNIP\.?[ \t]*:?[ \t]*\d{8}[ \t]?\d{6}[ \t]?\d[ \t]?\d{3}(?!\d)',
    'REKENING': r'\brekening[ \t]*(?:no\.?[ \t]*)?[:=]?[ \t]*\d(?:[ \t.-]?\d){7,19}(?![ \t.-]?\d)',
    'TELEPON': r'(?<!\w)(?:\+62|0)[ \t.-]?8(?:[ \t.-]?\d){8,11}(?![ \t.-]?\d)',
}


def _key(value: str) -> str:
    return ' '.join(value.casefold().split())


def redact_sop(text: str, entities: list[tuple[str, str]]) -> str:
    names = {}
    vocabulary = _lowercase_words(text)
    # A heading in capitals ("KENAIKAN GAJI BERKALA") usually also appears in title case ("Gaji Berkala").
    # Words of a title-case detection ("Rina Harsanti") never count, so a name in capitals stays masked.
    detected = {w for mention, label in entities if label in ALIASES and not mention.strip().isupper() for w in _key(mention).split()}
    capitalised = {w.lower() for w in re.findall(r'(?<!\w)[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ]+(?!\w)', text)} - detected
    companies = {
        _key(match.group(match.lastgroup)): 'ORG'
        for match in COMPANY_PATTERN.finditer(text)
        # Skip context-preposition matches that are actually generic SOP roles.
        # Legal matches (PT/CV + name) are always treated as company names.
        if match.lastgroup and not (
            match.lastgroup == 'context'
            and (
                _is_role(_key(match.group('context')))
                or _not_a_name(match.group('context'), _key(match.group('context')), vocabulary, text)
            )
        )
    }
    for mention, label in entities:
        name = _key(mention)
        if label not in ALIASES or _is_role(name) or ALIAS_PATTERN.fullmatch(name):
            continue
        if not name or mention not in text:
            raise ValueError('Invalid entity span')
        if _not_a_name(mention, name, vocabulary, text, capitalised):
            continue
        names.setdefault(name, label)
    names.update({name: label for name, label in companies.items() if not _is_role(name) and not ALIAS_PATTERN.fullmatch(name)})

    patterns = [rf'(?P<{label}>{pattern})' for label, pattern in IDENTIFIERS.items()]
    if names:
        terms = [r'\s+'.join(map(re.escape, name.split())) for name in sorted(names, key=len, reverse=True)]
        patterns.append(r'(?P<ENTITY>(?<!\w)(?:' + '|'.join(terms) + r')(?!\w))')

    aliases = {}
    counts = dict.fromkeys(ALIASES, 0)
    reserved = {_key(match.group()) for match in ALIAS_PATTERN.finditer(text)}

    def replace(match: re.Match) -> str:
        if match.lastgroup == 'REKENING':
            return 'rekening [REKENING]'
        if match.lastgroup == 'NIP':
            return 'NIP [NIP]'
        if match.lastgroup != 'ENTITY':
            return f'[{match.lastgroup}]'
        name = _key(match.group())
        label = names.get(name)
        if label is None:
            return '[ENTITAS]'
        if name not in aliases:
            while True:
                counts[label] += 1
                alias = f'{ALIASES[label]} {counts[label]}'
                if _key(alias) not in reserved and _key(alias) not in names:
                    aliases[name] = alias
                    break
        return aliases[name]

    return re.sub('|'.join(patterns), replace, text, flags=re.IGNORECASE)


def _batches(text: str):
    """Splits text at paragraph breaks into pieces of at most BATCH_CHARACTERS (a longer paragraph is cut).

    Entities are collected from every piece, then the whole text is redacted at once, so a name keeps the
    same alias throughout the document.
    """
    piece = ''
    for para in re.split(r'(\n\s*\n)', text):
        while len(para) > BATCH_CHARACTERS:
            if piece:
                yield piece
                piece = ''
            yield para[:BATCH_CHARACTERS]
            para = para[BATCH_CHARACTERS:]
        if len(piece) + len(para) > BATCH_CHARACTERS and piece:
            yield piece
            piece = ''
        piece += para
    if piece.strip():
        yield piece


def main() -> None:
    import spacy

    data = json.loads(sys.stdin.buffer.read(6 * MAX_CHARACTERS + 1024))
    text = unicodedata.normalize('NFC', data['text'])
    if not text.strip() or len(text) > MAX_CHARACTERS:
        raise ValueError('Invalid SOP text length')

    # An absolute local directory prevents the model loader from resolving a package name.
    model = Path(os.environ.get('FLOWLESS_SOP_NER_MODEL') or '.data/sop-ner').resolve()
    if not (model / 'config.cfg').is_file():
        raise FileNotFoundError('Local NER model unavailable')
    detector = spacy.load(model)
    labels = set(detector.get_pipe('ner').labels)
    if not ALIASES.keys() <= labels:
        raise ValueError('Local NER model must provide ORG and PER labels')
    entities = [(entity.text, entity.label_) for doc in detector.pipe(_batches(text)) for entity in doc.ents]
    sys.stdout.buffer.write(json.dumps({'text': redact_sop(text, entities)}, ensure_ascii=False).encode('utf-8'))


if __name__ == '__main__':
    try:
        main()
    except Exception:
        sys.exit(1)
