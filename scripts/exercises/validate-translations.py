import argparse
import hashlib
import json
from pathlib import Path
import re
import zipfile


ROOT = Path(__file__).resolve().parent


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError('Duplicate JSON key: ' + key)
        result[key] = value
    return result


def parse(text):
    return json.loads(text, object_pairs_hook=unique_object)


def validate(archive_path):
    snapshot_text = (ROOT / 'free-exercise-db.json').read_bytes()
    snapshot = parse(snapshot_text)
    source = {item['id']: item for item in snapshot}
    merged, reviews, differences = {}, {}, []
    with zipfile.ZipFile(archive_path) as archive:
        files = [name for name in archive.namelist() if not name.endswith('/')]
        if len(files) != len(set(files)):
            raise ValueError('Duplicate archive entries')
        translations = sorted(name for name in files if re.fullmatch(r'(?:translated/)?batch-\d{3}\.zh-CN\.json', name))
        expected = {name.replace('.zh-CN.json', '.review.json') for name in translations}
        if not translations or set(files) != set(translations) | expected:
            raise ValueError('Missing review files or unexpected archive entries')
        for name in translations:
            batch = parse(archive.read(name))
            review = parse(archive.read(name.replace('.zh-CN.json', '.review.json')))
            if not isinstance(batch, dict) or not batch or not isinstance(review, dict):
                raise ValueError('Expected translation/review objects: ' + name)
            if set(batch) - set(source) or set(batch) & set(merged):
                raise ValueError('Unknown or repeated source identity: ' + name)
            for source_id, entry in batch.items():
                if not isinstance(entry, dict) or set(entry) != {'name', 'instructions'}:
                    raise ValueError('Unexpected translation fields: ' + source_id)
                for field, limit in [('name', 100), ('instructions', 5000)]:
                    value = entry[field]
                    if not isinstance(value, str) or len(value) > limit or value != value.strip() or '```' in value:
                        raise ValueError('Invalid translated field: ' + source_id + '/' + field)
                if not entry['name'] or not re.search(r'[\u3400-\u9fff]', entry['name']):
                    raise ValueError('Missing Chinese name: ' + source_id)
                steps = source[source_id]['instructions']
                lines = entry['instructions'].split('\n') if entry['instructions'] else []
                if len(steps) != len(lines) or any(not line.strip() for line in lines):
                    raise ValueError('Translated steps do not align: ' + source_id)
                for index, (english, chinese) in enumerate(zip(steps, lines)):
                    if re.search(r'[A-Za-z]{3,}', chinese):
                        raise ValueError('Untranslated instruction: ' + source_id)
                    numbers = lambda text: re.findall(r'\d+(?:\.\d+)?', text)
                    if numbers(english) != numbers(chinese):
                        differences.append({'sourceId': source_id, 'step': index + 1, 'english': english, 'chinese': chinese})
                merged[source_id] = entry
            for source_id, items in review.items():
                if source_id not in batch or not isinstance(items, list) or not items:
                    raise ValueError('Invalid review identity: ' + name)
                for item in items:
                    if not isinstance(item, dict) or set(item) != {'field', 'reason'} or item['field'] not in {'name', 'instructions'} or not isinstance(item['reason'], str) or not item['reason'].strip():
                        raise ValueError('Invalid review entry: ' + source_id)
                reviews[source_id] = items
    if set(merged) != set(source):
        raise ValueError('Incomplete source identities')
    corrections = parse((ROOT / 'free-exercise-translation-review.json').read_bytes())['corrections']
    for source_id, correction in corrections.items():
        for field in ('name', 'instructions'):
            if field in correction:
                if merged[source_id][field] != correction[field]['before']:
                    raise ValueError('Correction no longer matches original: ' + source_id)
                merged[source_id][field] = correction[field]['after']
    report = {
        'snapshotSha256': hashlib.sha256(snapshot_text).hexdigest(),
        'archiveSha256': hashlib.sha256(Path(archive_path).read_bytes()).hexdigest(),
        'batches': len(translations), 'names': len(merged),
        'instructions': sum(bool(item['instructions']) for item in merged.values()),
        'steps': sum(len(item['instructions']) for item in snapshot),
        'missingSourceInstructions': [item['id'] for item in snapshot if not item['instructions']],
        'sourceReviews': reviews, 'numericDifferences': differences,
        'correctedExercises': len(corrections),
    }
    return {item['id']: merged[item['id']] for item in snapshot}, report


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Validate the original exercise translation ZIP before merging')
    parser.add_argument('archive', type=Path)
    parser.add_argument('--output', type=Path)
    parser.add_argument('--report', type=Path)
    args = parser.parse_args()
    translated, report = validate(args.archive)
    if args.output:
        existing = parse(args.output.read_bytes()) if args.output.exists() else {}
        for source_id, entry in translated.items():
            previous = existing.get(source_id, {})
            translated[source_id] = {**entry, **{field: value for field, value in previous.items() if value.strip()}}
        args.output.write_text(json.dumps(translated, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    if args.report:
        args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({key: value for key, value in report.items() if key not in {'sourceReviews', 'numericDifferences'}}, ensure_ascii=False, indent=2))
