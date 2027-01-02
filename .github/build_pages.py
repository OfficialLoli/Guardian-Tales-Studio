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
            depths = (1, 2, 3) if parts[:1] in (("hero_skin",), ("costume_wp",), ("card",), ("unlisted",)) else (1, 2)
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

# Local comics are direct children only. Publish the index even for an empty folder.
comics = out / "comics"
comics.mkdir(exist_ok=True)
images = sorted(f.name for f in comics.iterdir()
                if f.is_file() and f.suffix.lower() in {".png",".jpg",".jpeg",".webp",".gif",".avif"})
(comics / "index.json").write_text(json.dumps(images, ensure_ascii=False) + "\n", encoding="utf-8")

# Refresh only the published copy. An unavailable API must not break deployment.
if json.loads((out / 'news/comics.json').read_text(encoding='utf-8-sig')).get('source') == 'github':
    from urllib.request import urlopen
    try:
        url = 'https://api.github.com/repos/OfficialLoli/ComicsGT_RUS/contents/?ref=main'
        with urlopen(url, timeout=10) as response:
            rows = json.load(response)
        names = [entry['name'] for entry in rows if entry['type']=='file'
                 and entry['path']==entry['name']
                 and Path(entry['name']).suffix.lower() in {'.png','.jpg','.jpeg','.webp','.gif','.avif'}]
        if names:
            backup = out / 'news/comics-github.json'
            tmp = backup.with_suffix('.tmp')
            tmp.write_text(json.dumps(names, ensure_ascii=False, indent=2)+'\n',encoding='utf-8')
            tmp.replace(backup)
            print('Comics backup:',len(names))
    except (OSError,ValueError,TypeError,KeyError) as error:
        print('Keeping previous comics backup:',error)

# Refresh the small directory fallback only. Images and posts remain in NewsGT_RU.
config_file = out / "news/news-config.json"
config = json.loads(config_file.read_text(encoding="utf-8"))
if config.get("source") != "local":
    from urllib.request import urlopen
    try:
        with urlopen("https://api.github.com/repos/OfficialLoli/NewsGT_RU/git/trees/main?recursive=1", timeout=10) as response:
            tree = json.load(response)
        folders = [row["path"].rsplit("/", 1)[0] for row in tree["tree"]
                   if row["type"] == "blob" and re.fullmatch(r"(?:[0-9]{4}/)?[^_./][^/]*/post\.json", row["path"])]
        if folders and not tree.get("truncated"):
            config["fallbackFolders"] = folders
            config_file.write_text(json.dumps(config, ensure_ascii=False, indent=2)+"\n", encoding="utf-8")
            print("News folders:", len(folders))
    except (OSError,ValueError,TypeError,KeyError) as error:
        print("Keeping previous news folders:", error)

# Enable caching in the Pages artifact only. Keep the editable site live.
import hashlib
from urllib.parse import quote

# Keep the worker in js/ in Git, but serve it at the project root for full scope.
(out / "js" / "sw.js").replace(out / "sw.js")
entry = out / "index.html"
html = entry.read_text(encoding="utf-8")
tag = '<script defer src="js/start.js"'
if tag not in html or not (out / "sw.js").is_file():
    sys.exit("Missing GTStudio cache entry point")
entry.write_text(html.replace(tag, '<script defer data-cache src="js/start.js"', 1), encoding="utf-8")

def digest(path):
    h = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()

# One versioned read for the book, its chapters and maps. Keep source JSON editable.
lore = out / "lore"
if (lore / "book.json").is_file():
    bundle = lore / "book-index.json"
    documents = {file.relative_to(lore).as_posix(): json.loads(file.read_text(encoding="utf-8-sig"))
                 for file in sorted(lore.rglob("*.json")) if file != bundle}
    bundle.write_text(json.dumps(documents, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

from comic_video import build_comics
build_comics(lore)

versions = {}
for path in sorted(out.rglob("*")):
    if not path.is_file():
        continue
    name = path.relative_to(out).as_posix()
    if name in {"sw.js", "cache-manifest.json", "cache-version.json"}:
        continue
    suffix = path.suffix.lower()
    if suffix in {".mp4", ".webm", ".mov"} and not name.startswith("lore/video/"):
        continue
    if suffix in {".zip", ".rar", ".7z"} or path.stat().st_size > 32*1024*1024:
        continue
    versions[quote(name, safe="/-._~")] = digest(path)

manifest = out / "cache-manifest.json"
manifest.write_text(json.dumps(versions, separators=(",", ":")), encoding="utf-8")
(out / "cache-version.json").write_text(json.dumps(digest(manifest)), encoding="utf-8")
print("GTStudio cache entries:", len(versions))
