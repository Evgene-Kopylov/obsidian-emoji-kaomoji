#!/usr/bin/env python3
"""Скачивание кастомных эмодзи-наборов Telegram.

Набор задаётся ссылкой вида https://t.me/addemoji/<slug>.
Имена файлов делаются ASCII-совместимыми, потому что плагин использует
имя файла как :shortcode: (разрешены только буквы, цифры, _ + -).

Примеры:
    # разовый вход, сессия сохранится
    python tg_emoji.py login --phone +79990000000

    # скачать наборы во временную папку репозитория
    python tg_emoji.py download https://t.me/addemoji/PackName

Учётные данные API берутся из --api-id/--api-hash или TG_API_ID/TG_API_HASH.
Получить их: https://my.telegram.org/apps
"""

import argparse
import asyncio
import json
import logging
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path
from urllib.parse import urlparse

from telethon import TelegramClient
from telethon.errors import SessionPasswordNeededError
from telethon.tl.functions.messages import GetStickerSetRequest
from telethon.tl.types import (
    DocumentAttributeFilename,
    DocumentAttributeSticker,
    InputStickerSetShortName,
)

DEFAULT_SESSION = Path.home() / ".local" / "share" / "tg-emoji" / "session"
# временная папка внутри репозитория, а не в /tmp
DEFAULT_OUT = Path(__file__).resolve().parent.parent / ".tmp" / "emojis"

# Telethon любит писать в лог служебный шум вроде "Server resent the older message"
logging.getLogger("telethon").setLevel(logging.ERROR)

# MIME -> расширение исходника
MIME_EXT = {
    "application/x-tgsticker": ".tgs",  # Lottie
    "video/webm": ".webm",              # видео-эмодзи
    "image/webp": ".webp",
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/gif": ".gif",
}

LINK_RE = re.compile(r"(?:addemoji/|addstickers/|addemoji\?slug=)([A-Za-z0-9_]+)")


def session_path(value: str) -> Path:
    path = Path(value).expanduser()
    if path.suffix != ".session":
        path = Path(str(path) + ".session")
    return path


def login_state_path(session: str) -> Path:
    """Между запросом кода и вводом кода процесс перезапускается,
    поэтому phone_code_hash приходится хранить рядом с сессией."""
    return Path(str(session_path(session)) + ".login.json")


def get_credentials(args):
    api_id = args.api_id or os.environ.get("TG_API_ID")
    api_hash = args.api_hash or os.environ.get("TG_API_HASH")
    if not api_id or not api_hash:
        sys.exit(
            "Нужны api_id и api_hash (https://my.telegram.org/apps).\n"
            "Передайте их через --api-id/--api-hash или TG_API_ID/TG_API_HASH."
        )
    return int(api_id), api_hash.strip()


def parse_proxy(value: str | None):
    """Прокси для Telegram: socks5://host:port или просто host:port."""
    if not value:
        return None
    if "://" not in value:
        value = "socks5://" + value
    parsed = urlparse(value)
    scheme = parsed.scheme if parsed.scheme in ("socks5", "socks4", "http") else "socks5"
    if not parsed.hostname or not parsed.port:
        sys.exit(f"Не понимаю прокси: {value} (нужно socks5://host:port)")
    return (scheme, parsed.hostname, parsed.port)


def make_client(args) -> TelegramClient:
    api_id, api_hash = get_credentials(args)
    path = session_path(args.session)
    path.parent.mkdir(parents=True, exist_ok=True)
    proxy = parse_proxy(getattr(args, "proxy", None) or os.environ.get("TG_PROXY"))
    return TelegramClient(str(path), api_id, api_hash, proxy=proxy)


def slug_from_link(value: str) -> str:
    match = LINK_RE.search(value)
    if match:
        return match.group(1)
    if re.fullmatch(r"[A-Za-z0-9_]+", value):
        return value
    sys.exit(f"Не понимаю ссылку на набор: {value}")


def source_ext(doc) -> str:
    mime = (doc.mime_type or "").lower()
    if mime in MIME_EXT:
        return MIME_EXT[mime]
    for attr in doc.attributes:
        if isinstance(attr, DocumentAttributeFilename) and attr.file_name:
            return Path(attr.file_name).suffix.lower() or ".bin"
    return ".bin"


def doc_alt(doc, alts) -> str:
    alt = alts.get(doc.id)
    if alt:
        return alt
    for attr in doc.attributes:
        if isinstance(attr, DocumentAttributeSticker) and attr.alt:
            return attr.alt
    return ""


def alt_to_name(alt: str) -> str:
    """😀 -> grinning_face; всё, что не влезает в :shortcode:, выкидываем."""
    if not alt:
        return ""
    import emoji

    name = emoji.demojize(alt, language="en").strip(":")
    name = re.sub(r"[^A-Za-z0-9_+-]+", "_", name).strip("_")
    return name


def unique_name(base: str, index: int, used: set) -> str:
    name = base or f"emoji_{index:03d}"
    candidate = name
    suffix = 2
    while candidate in used:
        candidate = f"{name}_{suffix}"
        suffix += 1
    used.add(candidate)
    return candidate


def run(cmd):
    subprocess.run(cmd, check=True)


def ffmpeg_convert(src: Path, dst: Path, fmt: str, max_size, fps: int = 0):
    scale = None
    if max_size:
        # decrease не растягивает маленькие исходники
        scale = f"scale={max_size}:{max_size}:force_original_aspect_ratio=decrease"

    base = ["ffmpeg", "-y", "-v", "error", "-c:v", "libvpx-vp9", "-i", str(src)]
    frames = [f"fps={fps}"] if fps else []

    if fmt == "webp":
        cmd = base + ["-an", "-c:v", "libwebp_anim", "-pix_fmt", "yuva420p",
                      "-lossless", "0", "-q:v", "80", "-loop", "0"]
        if scale or frames:
            cmd += ["-vf", ",".join(frames + ([scale] if scale else []))]
        run(cmd + [str(dst)])
    elif fmt == "gif":
        graph = ",".join(frames + ([scale] if scale else []))
        if graph:
            graph += ","
        graph += (
            "split[a][b];[a]palettegen=reserve_transparent=1[p];"
            "[b][p]paletteuse=alpha_threshold=128"
        )
        run(base + ["-filter_complex", graph, "-loop", "0", str(dst)])
    elif fmt == "png":
        cmd = base + ["-frames:v", "1"]
        if scale:
            cmd += ["-vf", scale]
        run(cmd + [str(dst)])
    else:
        raise ValueError(f"Неизвестный формат: {fmt}")


def convert_tgs(src: Path, dst: Path, fmt: str, max_size, fps: int = 0):
    from rlottie_python import LottieAnimation

    anim = LottieAnimation.from_tgs(str(src))
    size_kwargs = {}
    if max_size:
        size_kwargs = {"width": max_size, "height": max_size}
    if fps:
        size_kwargs["fps"] = fps

    if fmt == "png":
        total = anim.lottie_animation_get_totalframe()
        # средний кадр обычно информативнее первого
        anim.save_frame(str(dst), frame_num=max(0, total // 2), **{
            k: v for k, v in size_kwargs.items() if k != "fps"
        })
    elif fmt in ("webp", "gif"):
        duration = anim.lottie_animation_get_duration()
        orig_fps = anim.lottie_animation_get_framerate()
        if fps and int(duration * fps) < 1:
            # очень короткая анимация: уменьшать fps нельзя, иначе 0 кадров
            fps = 0
        if int(duration * (fps or orig_fps)) < 1:
            # статичный tgs — сохраняем один кадр
            frame = anim.render_pillow_frame(
                frame_num=0,
                **{k: v for k, v in size_kwargs.items() if k != "fps"},
            )
            frame.save(str(dst), "WEBP" if fmt == "webp" else "GIF")
            return
        if fps:
            size_kwargs["fps"] = fps
        else:
            size_kwargs.pop("fps", None)
        anim.save_animation(str(dst), **size_kwargs)
    else:
        raise ValueError(f"Неизвестный формат: {fmt}")


def convert_static(src: Path, dst: Path, fmt: str, max_size):
    from PIL import Image

    with Image.open(src) as im:
        if max_size and max(im.size) > max_size:
            im.thumbnail((max_size, max_size), Image.LANCZOS)
        if fmt == "webp":
            im.save(dst, "WEBP", quality=90, method=4)
        elif fmt == "png":
            im.save(dst, "PNG")
        elif fmt == "gif":
            im.save(dst, "GIF")
        else:
            raise ValueError(f"Неизвестный формат: {fmt}")


def convert(src: Path, dst: Path, fmt: str, max_size, fps: int = 0):
    ext = src.suffix.lower()
    if fmt == "original":
        shutil.copy2(src, dst)
        return

    if ext == ".tgs":
        convert_tgs(src, dst, fmt, max_size, fps)
    elif ext == ".webm":
        ffmpeg_convert(src, dst, fmt, max_size, fps)
    elif ext in (".webp", ".png", ".jpg", ".jpeg", ".gif"):
        # статический webp без масштабирования копируем как есть
        if ext == ".webp" and fmt == "webp" and not max_size:
            shutil.copy2(src, dst)
        else:
            convert_static(src, dst, fmt, max_size)
    else:
        shutil.copy2(src, dst)


async def do_login(args):
    client = make_client(args)
    await client.connect()
    state_path = login_state_path(args.session)
    try:
        if await client.is_user_authorized():
            state_path.unlink(missing_ok=True)
            print(f"Сессия уже авторизована: {session_path(args.session)}")
            return

        # второй шаг для аккаунтов с 2FA
        if args.password:
            await client.sign_in(password=args.password)
            state_path.unlink(missing_ok=True)
            print(f"Вход выполнен, сессия: {session_path(args.session)}")
            return

        if not args.code:
            if not args.phone:
                sys.exit("Нужен --phone для первого входа")
            # первый шаг: отправить код и сохранить hash
            sent = await client.send_code_request(args.phone)
            state_path.write_text(
                json.dumps({"phone": args.phone, "phone_code_hash": sent.phone_code_hash}),
                encoding="utf-8",
            )
            print(f"Код отправлен на {args.phone}. Следующий шаг: login --code <код>")
            return

        if not state_path.exists():
            sys.exit("Нет сохранённого запроса кода: сначала запустите login --phone ...")
        state = json.loads(state_path.read_text(encoding="utf-8"))

        try:
            await client.sign_in(
                phone=state["phone"],
                code=args.code,
                phone_code_hash=state["phone_code_hash"],
            )
        except SessionPasswordNeededError:
            print("Включена 2FA: повторите с --password <пароль>")
            return

        state_path.unlink(missing_ok=True)
        print(f"Вход выполнен, сессия: {session_path(args.session)}")
    finally:
        await client.disconnect()


async def download_set(client, link: str, out: Path, args) -> dict:
    slug = slug_from_link(link)
    target = out if args.flat else out / slug
    target.mkdir(parents=True, exist_ok=True)
    raw_dir = target / "_raw"
    raw_dir.mkdir(exist_ok=True)

    result = await client(
        GetStickerSetRequest(stickerset=InputStickerSetShortName(short_name=slug), hash=0)
    )
    docs = result.documents or []
    title = result.set.title if result.set else slug
    total = len(docs)

    if args.limit and args.limit < total:
        if args.sample == "spread":
            # середины равных отрезков: для 1 берётся центр, для 2 — 25% и 75%
            picks = sorted({
                min(total - 1, max(0, round((i + 0.5) * total / args.limit - 0.5)))
                for i in range(args.limit)
            })
            docs = [docs[i] for i in picks]
        else:
            docs = docs[: args.limit]

    alts = {}
    for pack in result.packs or []:
        for doc_id in pack.documents:
            alts[doc_id] = pack.emoticon

    used = set()
    manifest = {"short_name": slug, "title": title, "count": total, "emojis": []}
    ok = failed = 0

    print(f"\n{slug} — «{title}», эмодзи: {len(docs)} из {total}")
    for index, doc in enumerate(docs, 1):
        alt = doc_alt(doc, alts)
        base = alt_to_name(alt) if args.naming == "alt" else f"{index:03d}"
        if args.prefix:
            prefix = slug.lower() if args.prefix == "auto" else args.prefix
            base = f"{prefix}_{base}" if base else prefix
        name = unique_name(base, index, used)

        ext = source_ext(doc)
        raw = raw_dir / f"{name}{ext}"
        fmt = args.format
        dst_ext = ext if fmt == "original" else f".{fmt}"
        dst = target / f"{name}{dst_ext}"

        try:
            ready = dst.exists() and dst.stat().st_size > 0
            if not ready:
                if not (raw.exists() and raw.stat().st_size > 0):
                    await client.download_media(doc, file=str(raw))
                if fmt == "original":
                    if raw != dst:
                        shutil.move(str(raw), str(dst))
                else:
                    convert(raw, dst, fmt, args.max_size, args.fps)
            ok += 1
            print(f"  [{index}/{len(docs)}] {dst.name}")
        except Exception as exc:  # noqa: BLE001 — один битый файл не должен рушить набор
            failed += 1
            print(f"  [{index}/{len(docs)}] {name}: ОШИБКА {exc}", file=sys.stderr)
            manifest["emojis"].append(
                {"index": index, "alt": alt, "id": doc.id, "error": str(exc)}
            )
            continue

        entry = {"index": index, "file": dst.name, "alt": alt, "id": doc.id}
        if fmt == "original":
            entry["file"] = raw.name
        manifest["emojis"].append(entry)

    if not args.keep_raw:
        shutil.rmtree(raw_dir, ignore_errors=True)

    (target / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    return {"slug": slug, "title": title, "ok": ok, "failed": failed, "target": target}


async def do_download(args):
    out = Path(args.out).expanduser()
    out.mkdir(parents=True, exist_ok=True)

    links = list(args.sets or [])
    if args.from_json:
        data = json.loads(Path(args.from_json).read_text(encoding="utf-8"))
        for item in data:
            links.append(item.get("link") or item["short_name"])
    if not links:
        sys.exit("Укажите ссылки на наборы или --from-json")

    client = make_client(args)
    await client.start()
    stats = []
    try:
        for link in links:
            stats.append(await download_set(client, link, out, args))
    finally:
        await client.disconnect()

    print("\nИтог:")
    for s in stats:
        print(f"  {s['slug']}: {s['ok']} ок, {s['failed']} ошибок -> {s['target']}")
    if any(s["failed"] for s in stats):
        sys.exit(1)


def main():
    parser = argparse.ArgumentParser(description="Скачивание эмодзи-наборов Telegram")
    parser.add_argument("--api-id", help="api_id с my.telegram.org (или TG_API_ID)")
    parser.add_argument("--api-hash", help="api_hash с my.telegram.org (или TG_API_HASH)")
    parser.add_argument(
        "--session",
        default=os.environ.get("TG_SESSION", str(DEFAULT_SESSION)),
        help="путь к файлу сессии",
    )
    parser.add_argument(
        "--proxy",
        default=os.environ.get("TG_PROXY"),
        help="прокси для Telegram, например socks5://127.0.0.1:10808 (или TG_PROXY)",
    )

    sub = parser.add_subparsers(dest="command", required=True)

    login = sub.add_parser("login", help="войти в аккаунт и сохранить сессию")
    login.add_argument("--phone", help="номер телефона, например +79990000000")
    login.add_argument("--code", help="код из Telegram (второй шаг)")
    login.add_argument("--password", help="пароль 2FA, если включён")

    download = sub.add_parser("download", help="скачать наборы")
    download.add_argument("sets", nargs="*", metavar="LINK", help="ссылка t.me/addemoji/<slug>")
    download.add_argument("--from-json", help="JSON-список наборов (short_name или link)")
    download.add_argument("-o", "--out", default=str(DEFAULT_OUT), help="папка назначения")
    download.add_argument(
        "--format", choices=("webp", "gif", "png", "original"), default="webp",
        help="формат результата (original — как в Telegram)",
    )
    download.add_argument(
        "--max-size", type=int, default=0,
        help="максимальная сторона в px (0 — не масштабировать)",
    )
    download.add_argument(
        "--fps", type=int, default=0,
        help="кадров в секунду (0 — как в оригинале)",
    )
    download.add_argument(
        "--limit", type=int, default=0,
        help="сколько эмодзи брать из набора (0 — все)",
    )
    download.add_argument(
        "--sample", choices=("first", "spread"), default="first",
        help="какие эмодзи брать при --limit: первые или равномерно",
    )
    download.add_argument("--flat", action="store_true", help="без подпапок на набор")
    download.add_argument(
        "--naming", choices=("alt", "index"), default="alt",
        help="alt — имя из эмодзи-символа, index — emoji_001",
    )
    download.add_argument(
        "--prefix", default="",
        help='префикс имён; "auto" — short_name набора',
    )
    download.add_argument("--keep-raw", action="store_true", help="оставить исходники в _raw/")

    args = parser.parse_args()

    if args.command == "login":
        asyncio.run(do_login(args))
    else:
        asyncio.run(do_download(args))


if __name__ == "__main__":
    main()
