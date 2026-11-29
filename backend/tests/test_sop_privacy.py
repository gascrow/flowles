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

    def test_preserves_sop_role_names_after_preposition(self):
        """Kepala Dinas, Staf Finance etc. must NOT be redacted as company names."""
        text = (
            'Berkas diserahkan oleh Kepala Dinas kepada Staf Finance. '
            'Petugas Loket menerima dokumen dari Kepala Seksi.'
        )
        result = redact_sop(text, [])
        self.assertIn('Kepala Dinas', result)
        self.assertIn('Staf Finance', result)
        self.assertIn('Petugas Loket', result)
        self.assertIn('Kepala Seksi', result)

    def test_preserves_regulation_titles(self):
        """Regulation titles starting with PermenPAN-RB, PP, UU, Perpres should not be redacted."""
        text = (
            'Prosedur ini mengacu pada PermenPAN-RB Nomor 35 Tahun 2012. '
            'Lihat juga Undang-Undang Nomor 25 Tahun 2009.'
        )
        result = redact_sop(text, [])
        self.assertIn('PermenPAN-RB', result)
        self.assertIn('Undang-Undang', result)

    def test_still_redacts_company_names_with_legal_prefix(self):
        """PT/CV + Title-Case names are still redacted even when preceded by a preposition."""
        text = 'Kontrak ditandatangani oleh PT Maju Jaya dan CV Sejahtera Abadi.'
        result = redact_sop(text, [])
        self.assertNotIn('PT Maju Jaya', result)
        self.assertNotIn('CV Sejahtera Abadi', result)
        self.assertIn('Perusahaan', result)

    def test_keeps_positions_and_units_that_ner_tags_as_organisations(self):
        text = "Kepala Bagian Umum menyetujui. Subbagian Kepegawaian mencatat. Rina Harsanti mengajukan."
        result = redact_sop(text, [('Kepala Bagian Umum', 'ORG'), ('Subbagian Kepegawaian', 'ORG'), ('Rina Harsanti', 'PER')])
        self.assertEqual(result, "Kepala Bagian Umum menyetujui. Subbagian Kepegawaian mencatat. Orang 1 mengajukan.")

    def test_keeps_capitalised_headings_acronyms_and_public_bodies(self):
        text = (
            "PROTOKOLER PENERIMAAN TAMU\nTamu datang dan tamu diterima oleh petugas. Pengajuan oleh PNS ke BKD Provinsi Jambi.\n"
            "HORTIKULTURA DAN PETERNAKAN\nKasubbag menerbitkan SPM dan DP3. Rina Harsanti mengajukan syarat-syarat."
        )
        result = redact_sop(text, [
            ('TAMU', 'PER'), ('PENERIMAAN', 'ORG'), ('PNS', 'ORG'), ('BKD Provinsi Jambi', 'ORG'), ('Jambi', 'ORG'),
            ('HORTIKULTURA DAN', 'ORG'), ('SPM', 'PER'), ('DP3', 'PER'), ('syarat-syarat', 'PER'), ('Rina Harsanti', 'PER'),
        ])
        self.assertEqual(result, text.replace('Rina Harsanti', 'Orang 1'))

    def test_still_masks_capitalised_person_names(self):
        text = 'DITETAPKAN OLEH\nKEPALA DINAS\nAKHMAD MAUSHUL\nNIP. 19651211'
        self.assertNotIn('AKHMAD MAUSHUL', redact_sop(text, [('AKHMAD MAUSHUL', 'PER')]))

    def test_keeps_capitalised_title_words_but_not_a_name_written_both_ways(self):
        text = 'KENAIKAN GAJI BERKALA\nKenaikan Gaji Berkala diajukan. RINA HARSANTI menyetujui. Rina Harsanti mencatat.'
        result = redact_sop(text, [('BERKALA', 'ORG'), ('RINA HARSANTI', 'PER'), ('Rina Harsanti', 'PER')])
        self.assertIn('KENAIKAN GAJI BERKALA', result)
        self.assertNotIn('RINA', result)
        self.assertNotIn('Rina', result)

    def test_masks_civil_servant_numbers(self):
        text = 'DITETAPKAN OLEH KEPALA DINAS\nNIP. 19651211 199009 1 001\nVerifikator NIP: 196512111990091001'
        result = redact_sop(text, [])
        self.assertNotIn('19651211', result)
        self.assertEqual(result.count('NIP [NIP]'), 2)
