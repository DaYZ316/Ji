import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import zipfile


ROOT = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('translations', ROOT / 'validate-translations.py')
validator = importlib.util.module_from_spec(spec)
spec.loader.exec_module(validator)


class TranslationValidationTests(unittest.TestCase):
    def test_duplicate_keys_are_rejected_at_every_level(self):
        for text in ['{"source":{},"source":{}}', '{"source":{"name":"甲","name":"乙"}}']:
            with self.assertRaisesRegex(ValueError, 'Duplicate JSON key'):
                validator.parse(text)

    def validate_fixture(self, entry, review=None):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'free-exercise-db.json').write_text(json.dumps([{'id': 'fixture', 'instructions': ['Hold for 10 seconds.']}]), encoding='utf-8')
            (root / 'free-exercise-translation-review.json').write_text('{"corrections":{}}', encoding='utf-8')
            archive_path = root / 'result.zip'
            with zipfile.ZipFile(archive_path, 'w') as archive:
                archive.writestr('translated/batch-001.zh-CN.json', json.dumps(entry, ensure_ascii=False))
                archive.writestr('translated/batch-001.review.json', json.dumps(review or {}, ensure_ascii=False))
            with patch.object(validator, 'ROOT', root):
                return validator.validate(archive_path)

    def test_valid_steps_are_accepted(self):
        translated, report = self.validate_fixture({'fixture': {'name': '静态保持', 'instructions': '保持10秒。'}})
        self.assertEqual(translated['fixture']['name'], '静态保持')
        self.assertEqual(report['numericDifferences'], [])

    def test_missing_steps_unknown_ids_and_unexpected_fields_are_rejected(self):
        for entry in [
            {'fixture': {'name': '保持', 'instructions': ''}},
            {'other': {'name': '保持', 'instructions': '保持10秒。'}},
            {'fixture': {'name': '保持', 'instructions': '保持10秒。', 'tips': '额外内容'}},
        ]:
            with self.assertRaises(ValueError):
                self.validate_fixture(entry)

    def test_invalid_review_and_numeric_changes_are_visible(self):
        entry = {'fixture': {'name': '静态保持', 'instructions': '保持20秒。'}}
        _, report = self.validate_fixture(entry)
        self.assertEqual(len(report['numericDifferences']), 1)
        with self.assertRaisesRegex(ValueError, 'Invalid review'):
            self.validate_fixture(entry, {'other': [{'field': 'name', 'reason': '疑点'}]})


if __name__ == '__main__':
    unittest.main()
