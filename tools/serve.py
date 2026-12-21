import os, webbrowser, json
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
home=Path(__file__).resolve().parents[1]
missing=[str(i) for i in range(1,8) if not (home/'parts'/f'{i}.txt').exists()]
if missing:
    raise SystemExit("В общей папке не хватает частей "+", ".join(missing)+". Распакуйте все семь ZIP в одно место.")
from hero_skin_folders import prepare
try:
    prepare(home)
except OSError as error:
    print("Не удалось создать папки костюмов:", error)
os.chdir(home)
groups=json.loads((home/'items/categories.json').read_text(encoding='utf-8-sig'))
listing={'/','/items/','/character/','/news/','/collections/','/wearers/'}
listing.update('/items/'+c['id']+'/' for c in groups)
class Local(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
    def end_headers(self):
        self.send_header("Cache-Control","no-store")
        super().end_headers()
    def do_GET(self):
        if self.headers.get("Host")!=self.server.url.split('//')[1]:
            return self.send_error(403)
        target=Path(self.translate_path(self.path))
        skin_group=target.parent in (home / "items" / "hero_skin", home / "items" / "costume_wp") and not target.is_symlink() and not target.name.startswith((".", "_"))
        if target.is_dir() and not skin_group and self.path.split('?')[0] not in listing:
            return self.send_error(403)
        return super().do_GET()
with ThreadingHTTPServer(('127.0.0.1',0),Local) as s:
    s.url='http://127.0.0.1:%d'%s.server_port
    print(s.url+'/index.html',flush=True)
    if not os.getenv('GT_TEST'):webbrowser.open(s.url+'/index.html')
    try:s.serve_forever()
    except KeyboardInterrupt:pass
