import unittest

from sop_privacy import redact_sop


class SopPrivacyTest(unittest.TestCase):
    def test_replaces_detected_names_and_identifiers_without_rewriting_steps(self):
        text = (
            "Tim Pengadaan menghubungi PT Contoh Abadi. "
            "Rina Harsanti mengirim NIK 0000000000000001 dan rekening: 0001234567 "
            "ke sop@contoh.invalid. PT CONTOH ABADI menjawab dalam 2 hari."
        )

        result = redact_sop(text, [('PT Contoh Abadi', 'ORG'), ('Rina Harsanti', 'PER')])

        self.assertEqual(
            result,
            "Tim Pengadaan menghubungi Perusahaan 1. "
            "Orang 1 mengirim NIK [NIK] dan rekening [REKENING] "
            "ke [EMAIL]. Perusahaan 1 menjawab dalam 2 hari.",
        )

    def test_rejects_detection_that_is_not_in_the_source(self):
        with self.assertRaises(ValueError):
            redact_sop('Tim Pengadaan memeriksa dokumen.', [('Karangan Model', 'ORG')])

    def test_preserves_existing_aliases_and_workflow_roles(self):
        text = 'Vendor A menyerahkan dokumen ke Tim Pengadaan. Direktur menyetujui dalam 2 hari.'
        self.assertEqual(redact_sop(text, [('Vendor A', 'ORG'), ('Tim Pengadaan', 'ORG')]), text)

    def test_masks_company_names_missed_or_misclassified_by_the_model(self):
        text = 'Tim Pengadaan menghubungi Astra International dan meneruskan berkas ke CV Mawar Pagi.'
        self.assertEqual(
            redact_sop(text, [('CV Mawar', 'PRD'), ('Astra International', 'LOC'), ('Tim Pengadaan', 'ORG')]),
            'Tim Pengadaan menghubungi Perusahaan 1 dan meneruskan berkas ke Perusahaan 2.',
        )
