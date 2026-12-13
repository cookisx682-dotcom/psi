"""Vlastné obrázky hier (Steam → Vlastnosti → Nastaviť vlastný banner/obal/logo) v nízkom rozlíšení
automaticky zväčší cez waifu2x-ncnn-vulkan, aby v knižnici neboli rozmazané.

Originál sa odloží do grid/psi-original/. Spracuje sa len obrázok menší než to, čo Steam zobrazuje,
takže zväčšený obrázok sa už znova nespracuje. Bez waifu2x sa nerobí nič.
"""
from __future__ import annotations

import base64
import logging
import re
import shutil
import struct
import subprocess
import tempfile
import time
from pathlib import Path

from . import cdp, core

log = logging.getLogger("psi.artwork")

# názov súboru v grid/ → (typ pre SetCustomArtworkForApp, minimálna šírka, ktorú Steam zobrazuje)
#   0 = obal (600×900), 1 = banner (3840×1240), 2 = logo, 3 = hlavička (920×430)
KINDS = [
    (re.compile(r"^(\d+)_hero\.(png|jpe?g)$", re.I), 1, 1920),
    (re.compile(r"^(\d+)p\.(png|jpe?g)$", re.I), 0, 600),
    (re.compile(r"^(\d+)_logo\.(png|jpe?g)$", re.I), 2, 640),
    (re.compile(r"^(\d+)\.(png|jpe?g)$", re.I), 3, 920),
]
MAX_SCALE = 4


def waifu2x() -> str | None:
    return shutil.which("waifu2x-ncnn-vulkan")


def model_dir() -> str | None:
    """Relatívna cesta sa hľadá vedľa programu (/usr/bin) – preto vždy plná cesta."""
    exe = waifu2x()
    cands = [Path("/usr/share/waifu2x-ncnn-vulkan/models-cunet"), Path("/usr/local/share/waifu2x-ncnn-vulkan/models-cunet")]
    if exe:
        cands.insert(0, Path(exe).resolve().parent / "models-cunet")
    return next((str(c) for c in cands if (c / "noise2_scale2.0x_model.param").exists()), None)


def image_size(path: Path) -> tuple[int, int] | None:
    """Rozmery PNG/JPEG bez knižníc."""
    try:
        with open(path, "rb") as f:
            head = f.read(26)
            if head[:8] == b"\x89PNG\r\n\x1a\n":
                return struct.unpack(">II", head[16:24])
            if head[:2] != b"\xff\xd8":
                return None
            f.seek(2)
            while True:
                b = f.read(1)
                while b and b != b"\xff":
                    b = f.read(1)
                while b == b"\xff":
                    b = f.read(1)
                if not b:
                    return None
                marker = b[0]
                if marker in (0xD8, 0x01) or 0xD0 <= marker <= 0xD7:
                    continue
                n = struct.unpack(">H", f.read(2))[0]
                if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
                    h, w = struct.unpack(">xHH", f.read(5))
                    return w, h
                f.seek(n - 2, 1)
    except (OSError, struct.error):
        return None


def grid_dirs() -> list[Path]:
    root = core.steam_root()
    return sorted(p for p in (root / "userdata").glob("*/config/grid") if p.is_dir()) if root else []


def upscale(src: Path, dst: Path, scale: int, noisy: bool) -> bool:
    exe, models = waifu2x(), model_dir()
    if not exe or not models:
        return False
    with tempfile.TemporaryDirectory(prefix="psi-art-") as tmp:
        cur, done = src, 1
        step = 0
        while done < scale:
            out = Path(tmp) / f"s{step}.png"
            # prvý krok odstráni aj kocky z JPEG kompresie, ďalšie už len zväčšujú
            r = subprocess.run([exe, "-i", str(cur), "-o", str(out), "-s", "2", "-n", "2" if noisy and step == 0 else "0",
                                "-m", models], capture_output=True, timeout=600)
            # bez modelu waifu2x skončí s kódom 0, ale vráti čierny obrázok – preto aj kontrola výpisu
            if r.returncode != 0 or not out.exists() or b" failed" in r.stderr:
                log.warning("waifu2x zlyhal pre %s: %s", src.name, r.stderr.decode(errors="replace")[-300:])
                return False
            cur, done, step = out, done * 2, step + 1
        if dst.suffix.lower() == ".png":
            shutil.copyfile(cur, dst)
            return True
        # JPEG: zápis .jpg vo waifu2x dáva čiernobiely obrázok – prevod cez ImageMagick alebo ffmpeg
        if shutil.which("magick"):
            cmd = ["magick", str(cur), "-quality", "95", "-sampling-factor", "4:4:4", str(dst)]
        elif shutil.which("ffmpeg"):
            cmd = ["ffmpeg", "-loglevel", "error", "-y", "-i", str(cur), "-q:v", "2", str(dst)]
        else:
            return False
        r = subprocess.run(cmd, capture_output=True, timeout=300)
        return r.returncode == 0 and dst.exists()


def tell_steam(appid: int, kind: int, path: Path) -> None:
    """Steam drží obrázok v pamäti – nový sa ukáže hneď, bez reštartu."""
    try:
        t = next((x for x in cdp.list_targets() if x.get("title") == "SharedJSContext"), None)
        if not t:
            return
        b64 = base64.b64encode(path.read_bytes()).decode()
        ext = "png" if path.suffix.lower() == ".png" else "jpg"
        s = cdp.Session(t, lambda *a: None)
        try:
            s.call("Runtime.evaluate", {"expression": f"SteamClient.Apps.SetCustomArtworkForApp({int(appid)}, '{b64}', '{ext}', {int(kind)})",
                                        "awaitPromise": True}, timeout=60)
        finally:
            s.close()
    except Exception as e:
        log.info("Steam sa neobnovil (%s) – nový obrázok uvidíš po reštarte Steamu", e)


_failed: set = set()


def scan() -> int:
    if not waifu2x():
        return 0
    done = 0
    for grid in grid_dirs():
        for f in sorted(grid.iterdir()):
            if not f.is_file():
                continue
            for rx, kind, need in KINDS:
                m = rx.match(f.name)
                if not m:
                    continue
                size = image_size(f)
                if not size or size[0] >= need:
                    break
                st = f.stat()
                if time.time() - st.st_mtime < 5 or (f, st.st_mtime) in _failed:   # Steam ho ešte zapisuje / už zlyhal
                    break
                scale = 2
                while size[0] * scale < need and scale < MAX_SCALE:
                    scale *= 2
                backup = grid / "psi-original" / f.name
                backup.parent.mkdir(exist_ok=True)
                shutil.copy2(f, backup)
                tmp = f.with_name(f".psi-{f.name}")
                if upscale(f, tmp, scale, noisy=True):
                    tmp.replace(f)
                    log.info("Obrázok %s zväčšený %d× (%dx%d → %s)", f.name, scale, size[0], size[1], image_size(f))
                    tell_steam(int(m.group(1)), kind, f)
                    done += 1
                else:
                    tmp.unlink(missing_ok=True)
                    _failed.add((f, st.st_mtime))
                break
    return done


def loop(enabled) -> None:
    time.sleep(30)
    warned = False
    while True:
        try:
            if enabled():
                if not waifu2x():
                    if not warned:
                        log.info("waifu2x-ncnn-vulkan nie je nainštalovaný – vlastné obrázky sa nezväčšujú")
                        warned = True
                else:
                    scan()
        except Exception:
            log.exception("vlastné obrázky")
        time.sleep(60)
