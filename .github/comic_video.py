"""Generate browser copies only inside the Pages output. Keep originals intact."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys


def build_comics(lore):
    listing = lore / "lists/comics.json"
    if not listing.is_file():
        return
    cache = os.getenv("GT_COMIC_CACHE")
    for episode in json.loads(listing.read_text(encoding="utf-8-sig")):
        if episode.get("locked") or not episode.get("video", "").endswith(".h265.mp4"):
            continue
        source = (lore / episode["video"]).resolve()
        if not source.is_relative_to((lore / "video").resolve()) or source.suffix != ".mp4":
            raise ValueError(f"Invalid comic path: {source}")
        fallback = source.with_name(source.name.removesuffix(".h265.mp4") + ".h264.mp4")
        if fallback.exists():
            raise FileExistsError(f"Reserved for automatic conversion: {fallback}")
        options = ["-map", "0:v:0", "-map", "0:a:0?", "-c:v", "libx264",
                   "-crf", "17", "-preset", "veryfast", "-pix_fmt", "yuv420p",
                   "-c:a", "copy", "-map_metadata", "-1", "-write_tmcd", "0",
                   "-movflags", "+faststart"]
        if cache:
            digest = hashlib.sha256(repr(options).encode())
            with source.open("rb") as stream:
                for chunk in iter(lambda: stream.read(1024 * 1024), b""):
                    digest.update(chunk)
            saved = Path(cache) / (digest.hexdigest() + ".mp4")
            if saved.is_file():
                shutil.copyfile(saved, fallback)
                print("Comic cache hit:", fallback.name)
                continue
        print("Encoding H.264:", source.name, flush=True)
        subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-n", "-i", str(source),
                        *options, str(fallback)], check=True)
        if cache:
            saved.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(fallback, saved)


if __name__ == "__main__":
    build_comics(Path(sys.argv[1]).resolve())
