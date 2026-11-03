"""Convert images from an explicitly downloaded, pinned free-exercise-db checkout.

Usage: python prepare-free-exercise-media.py /tmp/free-exercise-db-<revision>
Requires Pillow; never downloads files or connects to a database.
"""

import hashlib
import json
from pathlib import Path
import re
import sys

from PIL import Image, ImageOps


ROOT = Path(__file__).resolve().parents[2]
REVISION = "f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5"
SOURCE_DATA_SHA256 = "5bb747e3fc658f095a60dcbf6d53c96627acdcc6ffb6fffde86f7e26995d40bf"
CHANGES = "等比缩放至最长边 640px，转换为 WebP；未裁切或修改动作姿势"


def digest(data):
    return hashlib.sha256(data).hexdigest()


def write_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main():
    checkout = Path(sys.argv[1]).resolve()
    source_data = (checkout / "dist/exercises.json").read_bytes()
    if digest(source_data) != SOURCE_DATA_SHA256:
        raise ValueError("Source data does not match the pinned revision")
    license_bytes = (checkout / "LICENSE.md").read_bytes()
    if license_bytes != (ROOT / "scripts/exercises/free-exercise-db.LICENSE").read_bytes():
        raise ValueError("Source license changed")
    data = json.loads(source_data)
    local = json.loads((ROOT / "scripts/exercises/free-exercise-db.json").read_text())
    if {item["id"] for item in data} != {item["id"] for item in local}:
        raise ValueError("Image identities do not match the existing text snapshot")
    destination = ROOT / "frontend/public/exercise-media/free-exercise-db"
    destination.mkdir(parents=True, exist_ok=True)
    attribution = {
        "source": "free-exercise-db", "revision": REVISION,
        "sourceUrl": f"https://github.com/yuhonas/free-exercise-db/tree/{REVISION}",
        "author": "free-exercise-db contributors / wrkout", "license": "Unlicense",
        "licenseUrl": "https://unlicense.org/", "changes": CHANGES, "images": {},
    }
    exercises = []
    for item in data:
        source_id = item["id"]
        if not re.fullmatch(r"[a-zA-Z0-9_-]+", source_id):
            raise ValueError(f"Unexpected source ID: {source_id}")
        images = []
        for position, source_path in enumerate(item["images"]):
            if source_path != f"{source_id}/{position}.jpg":
                raise ValueError(f"Unexpected image path: {source_path}")
            original_path = checkout / "exercises" / source_path
            filename = f"{source_id}-{position}.webp"
            output = destination / filename
            with Image.open(original_path) as original:
                image = ImageOps.exif_transpose(original).convert("RGB")
                image.thumbnail((640, 640), Image.Resampling.LANCZOS)
                image.save(output, format="WEBP", quality=85, method=6)
                images.append({
                    "sourcePath": source_path, "sourceSha256": digest(original_path.read_bytes()),
                    "path": f"/exercise-media/free-exercise-db/{filename}",
                    "width": image.width, "height": image.height,
                    "sha256": digest(output.read_bytes()), "bytes": output.stat().st_size,
                })
            attribution["images"][filename] = f"https://raw.githubusercontent.com/yuhonas/free-exercise-db/{REVISION}/exercises/{source_path}"
        exercises.append({"sourceId": source_id, "images": images})
    manifest = {
        "source": "free-exercise-db", "revision": REVISION,
        "sourceDataSha256": SOURCE_DATA_SHA256, "licenseSha256": digest(license_bytes),
        "changes": CHANGES, "exercises": exercises,
    }
    write_json(ROOT / "scripts/exercises/free-exercise-media.json", manifest)
    write_json(destination / "ATTRIBUTION.json", attribution)
    (destination / "LICENSE.txt").write_bytes(license_bytes)
    legacy = json.loads((ROOT / "scripts/exercises/media.json").read_text())
    paths = {m["path"] for m in legacy.values()}
    paths.update(m["path"] for e in exercises for m in e["images"])
    (ROOT / "backend/src/main/resources/exercises/media-paths.txt").write_text(
        "\n".join(sorted(paths)) + "\n", encoding="utf-8")
    print(json.dumps({"exercises": len(exercises), "withMedia": sum(bool(e["images"]) for e in exercises),
                      "images": sum(len(e["images"]) for e in exercises),
                      "bytes": sum(m["bytes"] for e in exercises for m in e["images"])}))


if __name__ == "__main__":
    main()
