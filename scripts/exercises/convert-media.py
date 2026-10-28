"""Convert explicitly downloaded, attributed wger images to local WebP assets.

Usage: python scripts/exercises/convert-media.py <temporary download directory>
Does not download, invent attribution, or change exercise poses.
"""
from pathlib import Path
import hashlib
import json
import sys
from PIL import Image, ImageOps

root = Path(__file__).resolve().parents[2]
downloaded = Path(sys.argv[1])
sources = json.loads((root / "scripts/exercises/sources.json").read_text(encoding="utf-8"))
destination = root / "frontend/public/exercise-media"
destination.mkdir(parents=True, exist_ok=True)
processed = {}
attribution = {}
# 画面中出现第三方版权/站点水印，或明显非动作教学图的候选，不仅凭上传者声明发布。
excluded = {524, 416, 417, 445, 379, 448, 450, 452, 454}
for key in excluded:
    stale = (destination / f"wger-{key}.webp").resolve()
    if stale.parent != destination.resolve():
        raise ValueError("Unexpected generated media path")
    stale.unlink(missing_ok=True)
for record in sources["matched"].values():
    for item in record["images"]:
        key = str(item["id"])
        if item["id"] in excluded:
            continue
        if key in processed:
            continue
        try:
            with Image.open(downloaded / key) as original:
                image = ImageOps.exif_transpose(original)
                image.thumbnail((640, 640), Image.Resampling.LANCZOS)
                # 线稿含透明背景：统一合成白底，使深浅主题均可读，保留姿势与画面内容。
                if "A" in image.getbands():
                    rgba = image.convert("RGBA")
                    background = Image.new("RGBA", rgba.size, "white")
                    image = Image.alpha_composite(background, rgba).convert("RGB")
                else:
                    image = image.convert("RGB")
                name = f"wger-{key}.webp"
                output = destination / name
                image.save(output, format="WEBP", quality=85, method=6)
                processed[key] = {"path": f"/exercise-media/{name}", "width": image.width, "height": image.height,
                                  "sha256": hashlib.sha256(output.read_bytes()).hexdigest(), "bytes": output.stat().st_size}
                attribution[name] = {**item["credit"], "changes": "缩放并转换为 WebP；透明背景合成白底；未修改动作姿势"}
        except (OSError, ValueError) as error:
            print(f"Excluded invalid image {key}: {error}")
(root / "scripts/exercises/media.json").write_text(json.dumps(processed, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
(destination / "ATTRIBUTION.json").write_text(json.dumps(attribution, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(json.dumps({"images": len(processed), "bytes": sum(m["bytes"] for m in processed.values())}))
