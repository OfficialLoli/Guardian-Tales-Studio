"""Refresh list metadata without sending the full profile to the browser."""
import json
from pathlib import Path

def summary(file):
    card=json.loads(file.read_text(encoding='utf-8-sig'))
    hero=json.loads(file.with_name('hero.json').read_text(encoding='utf-8-sig'))
    profile=hero.get('profile',{})
    skins=profile.get('chibi',{}).get('skins',{})
    card['_rankProfile']={'chibi':{'skins':{k:True for k,v in skins.items() if v}},
                          **{k:True for k,v in profile.items() if k.startswith('chibi') and k.endswith('-icon') and v}}
    card['_stages']=[{'stars':stage.get('stars')} for stage in hero.get('ability',{}).get('stages',[])]
    card['entries']=[{key:e.get(key,'') for key in ('reward','count')}
                     for e in hero.get('progress',{}).get('entries',[])]
    return json.dumps(card,ensure_ascii=False,indent=2)+'\n'

def refresh(root):
    for file in (root/'character').glob('*/card.json'):
        if file.with_name('hero.json').is_file():
            file.write_text(summary(file),encoding='utf-8')

if __name__=='__main__':
    refresh(Path(__file__).resolve().parents[1])
