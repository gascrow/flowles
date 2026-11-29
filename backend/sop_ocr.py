"""Local OCR of one page image with RapidOCR (PP-OCR models on ONNX Runtime).

Reads PNG/JPEG bytes on stdin and writes Tesseract-style TSV on stdout (level 5 word rows), so the caller's
layout reconstruction and blank-page check work the same for both engines.

PP-OCR reads scanned tables and small print more accurately than Tesseract, but its recognizer often drops
the spaces between words ("tentangPembentukan"). It also returns a box per character, so spaces are put
back wherever the gap between two characters is wide compared with the line height.
"""

import sys

# A gap wider than this share of the line height between two characters is a word break.
SPACE_GAP = 0.28


def _xs(box):
    return [p[0] for p in box]


def _words(text, char_boxes, chars):
    """Splits one recognized line into (word, left, top, right, bottom) using the character boxes."""
    if not char_boxes or not chars or len(chars) != len(char_boxes):
        return None
    heights = sorted(b[2][1] - b[0][1] for b in char_boxes)
    height = heights[len(heights) // 2] or 1
    words, current = [], []
    for i, (ch, box) in enumerate(zip(chars, char_boxes)):
        if i and (ch == ' ' or min(_xs(box)) - max(_xs(char_boxes[i - 1])) > SPACE_GAP * height):
            if current:
                words.append(current)
            current = []
        if ch != ' ':
            current.append((ch, box))
    if current:
        words.append(current)
    # Capitals are wide and spaced apart, so "PT" or "CV" can split into single letters: join them again.
    merged = []
    for word in words:
        if merged and len(word) == 1 and word[0][0].isupper() and all(c.isupper() for c, _ in merged[-1]) and len(merged[-1]) <= 3:
            merged[-1] = merged[-1] + word
        else:
            merged.append(word)
    words = merged
    out = []
    for word in words:
        xs = [x for _, b in word for x in _xs(b)]
        ys = [p[1] for _, b in word for p in b]
        out.append((''.join(c for c, _ in word), min(xs), min(ys), max(xs), max(ys)))
    return out


def main() -> None:
    from rapidocr_onnxruntime import RapidOCR

    image = sys.stdin.buffer.read()
    if not image:
        raise ValueError('No image')
    # One thread: the caller already runs one OCR process per core.
    engine = RapidOCR(intra_op_num_threads=1, inter_op_num_threads=1)
    result, _ = engine(image, return_word_box=True)
    rows = ['level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext']
    for line_no, item in enumerate(result or [], start=1):
        box, text, score = item[0], item[1], item[2]
        conf = int(round(float(score) * 100))
        words = _words(text, item[3] if len(item) > 3 else None, item[4] if len(item) > 4 else None)
        if words is None:
            # No character boxes: keep the line as one run over its detection box.
            xs, ys = _xs(box), [p[1] for p in box]
            words = [(w, min(xs), min(ys), max(xs), max(ys)) for w in [text.strip()] if w]
        for word_no, (word, left, top, right, bottom) in enumerate(words, start=1):
            if not word.strip():
                continue
            rows.append('\t'.join(str(v) for v in (
                5, 1, 1, 1, line_no, word_no, int(left), int(top), max(1, int(right - left)), max(1, int(bottom - top)), conf, word,
            )))
    sys.stdout.write('\n'.join(rows) + '\n')


if __name__ == '__main__':
    try:
        main()
    except Exception:
        sys.exit(1)
