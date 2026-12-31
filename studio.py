"""Effect Studio Desktop. Windows, Python 3.10+, Node 24, .NET 10."""
import json, os, re, shutil, subprocess as sp, sys, time, urllib.request, winreg
from pathlib import Path
from tkinter import Tk, filedialog, messagebox
from desktop_window import Display, Windows, launch_panel

ROOT=Path(__file__).resolve().parent
PORT=18787
BASE=f'http://127.0.0.1:{PORT}'
os.chdir(ROOT)

def steam_libraries():
    roots=[]
    for hive,key,name in [
        (winreg.HKEY_CURRENT_USER,r'Software\Valve\Steam','SteamPath'),
        (winreg.HKEY_LOCAL_MACHINE,r'SOFTWARE\WOW6432Node\Valve\Steam','InstallPath'),
        (winreg.HKEY_LOCAL_MACHINE,r'SOFTWARE\Valve\Steam','InstallPath')]:
        try:
            with winreg.OpenKey(hive,key) as k:
                roots.append(Path(winreg.QueryValueEx(k,name)[0]))
        except OSError:
            pass
    roots.extend(Path(os.environ[k])/'Steam' for k in ('ProgramFiles(x86)','ProgramFiles') if k in os.environ)
    import ctypes
    mask=ctypes.windll.kernel32.GetLogicalDrives()
    for i in range(26):
        disk=chr(65+i)+':/'
        if mask & (1<<i) and ctypes.windll.kernel32.GetDriveTypeW(disk)==3:
            roots.extend(Path(disk)/name for name in ('Steam','SteamLibrary','Games/Steam','Games/SteamLibrary'))
    for steam in dict.fromkeys(roots):
        for vdf in ('steamapps/libraryfolders.vdf','config/libraryfolders.vdf'):
            try:
                data=(steam/vdf).read_text(encoding='utf8')
                roots.extend(Path(p.replace(chr(92)*2,chr(92))) for p in re.findall(r'"path"\s+"([^"]+)"',data))
            except OSError:
                continue
    return list(dict.fromkeys(roots))

def previous_download():
    folder=Path.home()/'Downloads'
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER,r'Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders') as k:
            folder=Path(os.path.expandvars(winreg.QueryValueEx(k,'{374DE290-123F-4565-9164-39C4925E467B}')[0]))
    except OSError:
        pass
    file=folder/'pak14_dir.vpk'
    return str(file) if file.is_file() else ''

def game():
    suffix='steamapps/common/dota 2 beta/game/dota/pak01_dir.vpk'
    roots=steam_libraries()
    saved=ROOT/'game-path.txt'
    paths=([Path(saved.read_text(encoding='utf8'))] if saved.exists() else [])+[r/suffix for r in roots]
    for p in paths:
        if p.is_file():return p
    Tk().withdraw()
    file=filedialog.askopenfilename(title='Dota 2 — game/dota/pak01_dir.vpk',filetypes=[('Dota 2','pak01_dir.vpk')])
    if not file:sys.exit()
    saved.write_text(file,encoding='utf8')
    return Path(file)

def get(path):
    with urllib.request.urlopen(BASE+path,timeout=100) as response:
        return json.load(response)

def catalog(archive,previous):
    source=get('/api/catalog?view=desktop')
    world=get('/api/cosmetics?view=browser')
    heroes=[]
    for h in source['heroes']:
        hero={k:h[k] for k in ('id','name','baseHeroId','isPersona','sets','defaultSlotModels','primaryAttribute','entitySlots','defaultCosmeticUnsupported','searchAliases','nameRu','hasKineticGems') if k in h}
        hero['items']=[{k:i[k] for k in ('id','slot','name','rarity','isDefault','imageInventory','styleId','styleName','styleGroupId','effects','specialKind','previewUnsupported','styleUnsupported','setEntity','entityKind','cosmeticUnsupported') if k in i}
                       for i in h['items'] if i.get('slot') and not i.get('styleUnsupported')]
        hero['slots']=list(dict.fromkeys(i['slot'] for i in hero['items'] if i['slot'] not in ('persona_selector','taunt')))
        heroes.append(hero)
    heroes.sort(key=lambda h:h['name'].casefold())
    effects=source.get('desktopEffects') or [{'id':e['id'],'name':e['name']} for e in source['effects']]
    effect_info={e['id']:e for e in effects}
    # Keep the courier catalogue's stricter availability checks; add its icon and color metadata.
    world['courierEffects']=[{**effect_info.get(e['id'],{}),**e} for e in world.get('courierEffects',[])]
    data=dict(version=(ROOT/'DesktopVersion.txt').read_text(encoding='utf-8-sig').strip(),gems=source.get('desktopGems',[]),arcanas={h:source.get(h+'Arcana',False) for h in ('techies','terrorblade')},destination=str(archive.parent.parent/"dota_russian"),previous=bool(previous),heroes=heroes,world=world,effects=effects,
              patcher=source['patcherReady'],viewer=source['assetBridgeReady'])
    target=ROOT/'public/panel-data.json'
    tmp=target.with_suffix('.tmp')
    tmp.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf8')
    tmp.replace(target)
    print(len(heroes),'heroes and personas',len(world['items']),'cosmetics',flush=True)

def splash(prepare, windows, display):
    from concurrent.futures import ThreadPoolExecutor
    from tkinter import Canvas
    root=Tk()
    root.withdraw()
    root.overrideredirect(True)
    root.attributes('-topmost', True)
    if display is None:
        display=Display(0,0,root.winfo_screenwidth(),root.winfo_screenheight())
    x,y,width,height=display.splash()
    root.geometry(f'{width}x{height}+{x}+{y}')
    canvas=Canvas(root,bg='#0c0c0d',highlightthickness=1,highlightbackground='#282828')
    canvas.pack(fill='both',expand=True)
    sx,sy=width/420,height/148
    canvas.create_text(28*sx,38*sy,text='Effect Studio',fill='white',font=('Segoe UI',17,'bold'),anchor='w')
    canvas.create_text(28*sx,77*sy,text='Проверяем файлы и запускаем Effect Studio…',fill='#aaa',font=('Segoe UI',11),anchor='w')
    canvas.create_line(28*sx,112*sy,392*sx,112*sy,fill='#252525',width=3)
    bar=canvas.create_line(28*sx,112*sy,30*sx,112*sy,fill='#00d87a',width=3)
    root.update_idletasks()
    if windows is not None:
        windows.place_splash(root.winfo_id(),(x,y,width,height))
    root.state("normal")
    if windows is not None:
        windows.place_splash(root.winfo_id(),(x,y,width,height))

    with ThreadPoolExecutor(1) as pool:
        future=pool.submit(prepare,display)
        start=time.monotonic()
        def tick():
            if future.done():
                root.quit()
                return
            t=(time.monotonic()-start)*186%454
            canvas.coords(bar,(28+max(0,t-90))*sx,112*sy,(28+min(t,364))*sx,112*sy)
            root.after(16,tick)
        try:
            root.after(16,tick)
            root.mainloop()
        finally:
            root.destroy()
        return future.result()

def main():
    server_only='--server' in sys.argv
    windows=None if server_only else Windows.available()
    if windows is not None:
        windows.enable_monitor_dpi()
    display=windows.display_at_cursor() if windows is not None else None
    node=shutil.which('node')
    if not node:raise RuntimeError('Установите Node.js 24 x64.')
    edge=next((Path(os.getenv(d,''))/exe for d in ('ProgramFiles(x86)','ProgramFiles','LOCALAPPDATA')
               for exe in ('Microsoft/Edge/Application/msedge.exe','Google/Chrome/Application/chrome.exe')
               if (Path(os.getenv(d,''))/exe).is_file()),None)
    if not edge:raise RuntimeError('Нужен Microsoft Edge или Google Chrome.')
    dotnet=shutil.which('dotnet')
    if not dotnet or b'Microsoft.NETCore.App 10.' not in sp.check_output([dotnet,'--list-runtimes']):
        raise RuntimeError('Установите .NET Runtime 10 x64.')
    config=json.loads(Path('config.example.json').read_text())
    config.update(port=PORT,terrainSync=False)
    archive=game().resolve()
    config['archives'].append(str(archive))
    env=dict(os.environ, EFFECT_PYTHON=sys.executable, EFFECT_ARCHIVE=str(archive), EFFECT_PREVIOUS=previous_download())
    Path('config.json').write_text(json.dumps(config),encoding='utf8')
    with open('desktop.log','w',encoding='utf8') as log:
        proc=sp.Popen([node,'server.mjs'],stdout=log,stderr=log,env=env,creationflags=sp.CREATE_NO_WINDOW)
        try:
            def prepare():
                for _ in range(600):
                    if proc.poll() is not None:raise RuntimeError('Сервер остановлен. Проверьте desktop.log и порт 18787.')
                    log.flush()
                    if BASE in Path('desktop.log').read_text(encoding='utf8',errors='replace'):break
                    time.sleep(.2)
                else:raise RuntimeError('Сервер не ответил за 120 секунд.')
                catalog(archive,env['EFFECT_PREVIOUS'])
            if server_only:
                prepare()
                proc.wait()
            else:
                profile=Path(os.environ['LOCALAPPDATA'])/'EffectStudioPanel'
                url=BASE+'/panel.html'
                def prepare_panel(panel_display):
                    prepare()
                    return launch_panel(edge,url,profile,panel_display,windows)
                session=splash(prepare_panel,windows,display)
                if not session.wait():
                    import webbrowser
                    if not webbrowser.open(url):
                        raise RuntimeError(f'Не удалось открыть интерфейс: {url}')
                    messagebox.showinfo('Effect Studio','Панель открыта в браузере. Нажмите ОК после окончания работы, чтобы остановить сервер.')
        finally:
            if proc.poll() is None:proc.terminate()
            proc.wait()

if __name__=='__main__':
    if '--pick-minify' in sys.argv:
        window=Tk()
        window.withdraw()
        window.attributes('-topmost',True)
        selected=filedialog.askopenfilename(parent=window,title='Dota2-Minify',filetypes=[('Dota2-Minify','Minify.exe')])
        window.destroy()
        print(json.dumps(selected))
        sys.exit(0)
    try:main()
    except Exception as exc:
        if '--server' in sys.argv:raise
        messagebox.showerror('Effect Studio',str(exc))
        sys.exit(1)

