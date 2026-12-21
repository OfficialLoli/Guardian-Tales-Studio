"""Build the static GTStudio site into a new directory outside the checkout."""
import json
import re
import shutil
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
out = Path(sys.argv[1]).resolve()
if out.is_relative_to(root) or not (root / "index.html").is_file():
    sys.exit("Expected index.html at repository root and an external output directory")

def ignore(directory, names):
    return [name for name in names if name.startswith(".")
            or name in {"folders.json", "catalog-index.json", "node_modules"}
            or (Path(directory) / name).is_symlink()]

shutil.copytree(root, out, ignore=ignore)
groups = {"character":"card.json", "items":"item.json",
          "news":"post.json", "collections":"set.json"}
index = {}
for group, marker in groups.items():
    base = out / group
    entries = index[group] = []
    seen = {}
    for file in sorted(base.rglob(marker)):
        parts = file.parent.relative_to(base).parts
        if not file.is_file() or any(p.startswith("_") for p in parts):
            continue
        depths = (1,)
        if group == "items":
            depths = (1, 2, 3) if parts[:1] in (("hero_skin",), ("costume_wp",)) else (1, 2)
        if len(parts) not in depths or not all(
                re.fullmatch(r"[a-zA-Z0-9-][a-zA-Z0-9_.-]*", p) for p in parts):
            sys.exit(f"Unsupported catalog path: {file.relative_to(out)}")
        key = parts[-1]
        if key in seen:
            sys.exit(f"Duplicate ID: {seen[key]} and {file.relative_to(out)}")
        seen[key] = file.relative_to(out)
        entries.append("/".join(parts))
    print(group, len(entries))
(out / "folders.json").write_text(json.dumps(index, indent=2) + "\n", encoding="utf-8")
