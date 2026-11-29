"""Local SOP text redaction. The command reads and writes JSON through pipes."""

import json
import os
import re
import sys
import unicodedata
from pathlib import Path

MAX_CHARACTERS = 100_000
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
}


def _is_role(name: str) -> bool:
    return name in GENERIC_ROLES or (name.split(' ', 1)[0] in ROLE_HEADS)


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
    'REKENING': r'\brekening[ \t]*(?:no\.?[ \t]*)?[:=]?[ \t]*\d(?:[ \t.-]?\d){7,19}(?![ \t.-]?\d)',
    'TELEPON': r'(?<!\w)(?:\+62|0)[ \t.-]?8(?:[ \t.-]?\d){8,11}(?![ \t.-]?\d)',
}


def _key(value: str) -> str:
    return ' '.join(value.casefold().split())


def redact_sop(text: str, entities: list[tuple[str, str]]) -> str:
    names = {}
    companies = {
        _key(match.group(match.lastgroup)): 'ORG'
        for match in COMPANY_PATTERN.finditer(text)
        # Skip context-preposition matches that are actually generic SOP roles.
        # Legal matches (PT/CV + name) are always treated as company names.
        if match.lastgroup and not (
            match.lastgroup == 'context'
            and _is_role(_key(match.group('context')))
        )
    }
    for mention, label in entities:
        name = _key(mention)
        if label not in ALIASES or _is_role(name) or ALIAS_PATTERN.fullmatch(name):
            continue
        if not name or mention not in text:
            raise ValueError('Invalid entity span')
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
    entities = [(entity.text, entity.label_) for entity in detector(text).ents]
    sys.stdout.buffer.write(json.dumps({'text': redact_sop(text, entities)}, ensure_ascii=False).encode('utf-8'))


if __name__ == '__main__':
    try:
        main()
    except Exception:
        sys.exit(1)
