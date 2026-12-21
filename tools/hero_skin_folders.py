"""Create missing costume directories without modifying existing skins."""
import re
from pathlib import Path

def prepare(home):
    for card in (home / "character").glob("*/card.json"):
        hero = card.parent
        if (not re.fullmatch(r"[a-zA-Z0-9-][a-zA-Z0-9_.-]*", hero.name)
                or not (hero / "hero.json").is_file() or hero.is_symlink()):
            continue
        folder = home / "items" / "hero_skin" / hero.name
        if folder.exists():
            continue
        folder.mkdir(parents=True, exist_ok=True)
        (folder / ".gitkeep").touch(exist_ok=True)

if __name__ == "__main__":
    prepare(Path(__file__).resolve().parents[1])
