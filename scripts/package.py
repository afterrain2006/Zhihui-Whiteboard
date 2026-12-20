
"""Build a Windows portable directory and a separate development archive."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from shutil import copyfile, which
from argparse import ArgumentParser
import json

base = Path(__file__).resolve().parents[1]
parser = ArgumentParser()
parser.add_argument('target', type=Path)
args = parser.parse_args()
out = args.target.resolve()
app = out/'知绘白板'
runtime = app/'app'
node = Path(which('node.exe')).resolve()
assert node.is_file() and (node.parent/'LICENSE').is_file()
assert (base/'dist'/'index.html').is_file()
assert (base/'data'/'medians.json.gz').is_file()

def place(src, dest):
    dest.parent.mkdir(exist_ok=True, parents=True)
    copyfile(src, dest)

def tree(src, dest):
    for file in src.rglob('*'):
        if file.is_file():
            place(file, dest / file.relative_to(src))

tree(base/'dist',runtime/'dist')
place(base/'data'/'medians.json.gz',runtime/'data'/'medians.json.gz')
place(base/'LICENSE',app/'LICENSE')
place(base/'docs'/'ARPHICPL.TXT',runtime/'licenses'/'ARPHICPL.TXT')
for src in (base/'licenses').glob('*'):
    if src.name.startswith(('fflate-', 'perfect-freehand-')):
        continue
    place(src,runtime/'licenses'/src.name)
place(base/'server.mjs',runtime/'server.mjs')
place(base/'scripts'/'slide.ps1',runtime/'scripts'/'slide.ps1')
place(node,runtime/'node.exe')
place(node.parent/'LICENSE',runtime/'licenses'/'Node-LICENSE.txt')

cmd = r"""@echo off
setlocal
chcp 65001 >nul
pushd "%~dp0"
if not exist "app\node.exe" (
  echo Please extract the entire package first.
  pause
  exit /b 1
)
"app\node.exe" "app\server.mjs" --open
if errorlevel 1 pause
popd
endlocal
"""
(app/'启动知绘白板.cmd').write_text(cmd,encoding='ascii',newline='\r\n')
(app/'使用说明.md').write_text((base/'使用说明.md').read_text('utf8'), encoding='utf-8-sig')
basic=(base/'public'/'teacher.txt').read_text('utf-8')
advanced=(base/'public'/'advanced.txt').read_text('utf-8')
(app/'给 AI 的白板说明.txt').write_text(basic+'\n\n'+advanced+'\n',encoding='utf-8-sig',newline='\r\n')
(runtime/'licenses'/'NOTICES.txt').write_text(
    'Hanzi Writer Data v2.0.1, Make Me a Hanzi, Arphic Technology Co., Ltd.\n'
    'On 2026-12-19 the centerlines in data/medians.json.gz were extracted from the medians field and compressed. '
    'The derived data is available under the Arphic Public License. See hanzi-writer-data-ARPHICPL.TXT.\n'
    'Source: https://github.com/chanind/hanzi-writer-data\n'
    'The preparation script is distributed with the source archive.\n'
    'Third-party component licenses are in this folder. Package versions:\n'
    +json.dumps(json.loads((base/'package.json').read_text('utf8'))['dependencies'],indent=2),
    encoding='utf8')

def pack(folder,filename,files):
    paths=list(files)
    with ZipFile(filename,'w',ZIP_DEFLATED,compresslevel=6) as z:
        for p in paths:
            if p.is_file():
                z.write(p,folder/p.relative_to(app if folder.name=='知绘白板' else base))
    with ZipFile(filename) as z:
        assert z.testzip() is None
        assert not any('node_modules' in name or name.endswith('.env') or 'tests/tmp' in name for name in z.namelist())
        print(filename.name,len(z.namelist()),filename.stat().st_size)

files=[base/p for p in ('README.md','使用说明.md','index.html','tsconfig.json','vite.config.ts','package.json','package-lock.json','server.mjs','public/mark.svg','public/teacher.txt','public/advanced.txt')]
files+=[base/p for p in ('LICENSE','.gitignore','.gitattributes','docs/classroom.png','docs/ask-board.png','docs/conversation.png','docs/ARPHICPL.TXT')]
files+=list((base/'src').glob('*.ts*'))+list((base/'src').glob('*.css'))
files+=[base/'scripts'/p for p in ('prepare.mjs','package.py','slide.ps1')]
files+=list((base/'tests').glob('*.mjs'))
pack(Path('知绘白板-源码'),out/'知绘白板-源码.zip',files)
place(out/'知绘白板-源码.zip',app/'source.zip')
portable_files = [p for p in app.rglob('*') if not p.is_relative_to(runtime/'dist') or (base/p.relative_to(runtime)).is_file()]
pack(Path('知绘白板'),out/'知绘白板-Windows便携版.zip',sorted(portable_files))
