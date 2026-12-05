from django.test import SimpleTestCase
from core.terminology import TERMINOLOGY, REQUIRED_TERM_KEYS, get_terms


class TerminologyCompletenessTests(SimpleTestCase):
    def test_all_client_types_and_languages_have_all_required_keys(self):
        for client_type in ('SOCIETY', 'HOSPITAL', 'OFFICE'):
            self.assertIn(client_type, TERMINOLOGY)
            for lang in ('en', 'hi'):
                self.assertIn(lang, TERMINOLOGY[client_type])
                terms = TERMINOLOGY[client_type][lang]
                for key in REQUIRED_TERM_KEYS:
                    self.assertIn(
                        key,
                        terms,
                        f"Missing terminology key '{key}' for {client_type}/{lang}",
                    )
                    self.assertTrue(
                        isinstance(terms[key], str) and terms[key].strip(),
                        f"Empty terminology value for '{key}' in {client_type}/{lang}",
                    )

    def test_get_terms_expected_mappings_and_fallback(self):
        self.assertEqual(get_terms('SOCIETY', 'en')['admin'], 'Chairman')
        self.assertEqual(get_terms('HOSPITAL', 'en')['requester'], 'Ward in-charge')
        self.assertEqual(get_terms('OFFICE', 'en')['unit'], 'Floor')
        self.assertEqual(get_terms('UNKNOWN', 'en')['client'], 'Society')

