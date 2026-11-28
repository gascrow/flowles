import unittest

from flowles.utils.password_reset import CODE_BUCKET_SECONDS, make_reset_code, verify_reset_code

SECRET = 'test-secret'
NOW = 1_800_000_000.0


class ResetCodeTest(unittest.TestCase):
    def code(self, user='u1', pw='hash-a', stamp='s1', now=NOW):
        return make_reset_code(SECRET, user, pw, stamp, now=now)

    def verify(self, code, user='u1', pw='hash-a', stamp='s1', now=NOW):
        return verify_reset_code(SECRET, user, pw, stamp, code, now=now)

    def test_roundtrip_and_format(self):
        code = self.code()
        self.assertRegex(code, r'^\d{6}$')
        self.assertTrue(self.verify(code))
        self.assertTrue(self.verify(f' {code} '))

    def test_wrong_code_rejected(self):
        code = self.code()
        wrong = f'{(int(code) + 1) % 1_000_000:06d}'
        self.assertFalse(self.verify(wrong))
        self.assertFalse(self.verify(''))

    def test_valid_next_bucket_expired_after_two(self):
        code = self.code()
        self.assertTrue(self.verify(code, now=NOW + CODE_BUCKET_SECONDS))
        self.assertFalse(self.verify(code, now=NOW + 2 * CODE_BUCKET_SECONDS))

    def test_voided_by_password_or_session_change(self):
        code = self.code()
        self.assertFalse(self.verify(code, pw='hash-b'))
        self.assertFalse(self.verify(code, stamp='s2'))

    def test_bound_to_user(self):
        self.assertFalse(self.verify(self.code(user='u1'), user='u2'))


if __name__ == '__main__':
    unittest.main()
