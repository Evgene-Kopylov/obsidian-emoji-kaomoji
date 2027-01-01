#!/usr/bin/env python3
"""Сборка src/data/text-symbols.json: текстовые символы Unicode по коллекциям.

Символы, которые уже есть в стандартных эмодзи (standard-emoji.json),
пропускаются — эта библиотека дополняет эмодзи, а не дублирует их.
Английские алиасы пишутся в src/data/lang/en.json; русские — в ru.json
и скриптом не трогаются.
"""

import json
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src/data/text-symbols.json"
LANG_EN = ROOT / "src/data/lang/en.json"

# (short_name, title, ranges)
COLLECTIONS = [
    ("arrows", "Стрелки", [(0x2190, 0x21FF), (0x27F0, 0x27FF)]),
    ("math", "Математика", [(0x2200, 0x22FF), (0x27C0, 0x27EF)]),
    ("geometry", "Геометрия", [(0x25A0, 0x25FF)]),
    ("symbols", "Символы", [(0x2600, 0x26FF), (0x2B00, 0x2BFF)]),
    ("dingbats", "Дингбаты", [(0x2700, 0x27BF)]),
    ("letterlike", "Буквоподобные", [(0x2100, 0x214F)]),
    ("currency", "Валюта", [(0x0024, 0x0024), (0x00A2, 0x00A5), (0x20A0, 0x20CF)]),
    ("numbers", "Числа и дроби", [(0x2150, 0x218F)]),
    ("typography", "Типографика", [(0x2000, 0x2027), (0x2039, 0x203A)]),
]

# Явные наборы (блоки, где много мусора — берём только нужное).
EXTRA = [
    ("keyboard", "Клавиши и техника", "⌘⌥⎋⌫⌦⌃⌤⏎⏏⌨⏭⏮⏯⏸⏹⏺⏩⏪⏫⏬⏰⏱⏲⏳"),
    ("latin1", "Пунктуация", "¡¦§¨©ª«¬®¯°±²³´µ¶·¸¹º»¼½¾¿×÷"),
]

SKIP = {"Cc", "Cf", "Cs", "Co", "Cn", "Zs", "Zl", "Zp", "Mn", "Mc", "Me"}


def slug(name: str) -> str:
    return "".join(c if c.isalnum() else "_" for c in name.lower()).strip("_")


def main() -> None:
    std = json.loads((ROOT / "src/data/standard-emoji.json").read_text(encoding="utf-8"))
    used = {e["emoji"] for e in std["emojis"]}
    FE0F = "\ufe0f"

    def is_emoji(ch: str) -> bool:
        return ch in used or ch + FE0F in used

    # Английские алиасы из текущего en.json сохраняются: их можно дописывать
    # прямо в src/data/lang/en.json, и пересборка их не потеряет.
    lang_en = (
        json.loads(LANG_EN.read_text(encoding="utf-8"))
        if LANG_EN.exists()
        else {"standard-emoji": {}, "text-symbols": {}, "kaomoji": {}}
    )
    saved: dict[str, list[str]] = lang_en.get("text-symbols", {})

    def collect_aliases(name: str) -> list[str]:
        aliases = [name.replace("_", " "), name]
        aliases.extend(saved.get(name, []))
        return list(dict.fromkeys(aliases))

    out = {"version": 1, "collections": []}
    seen = set()
    total = 0

    for short, title, ranges in COLLECTIONS:
        items = []
        for start, end in ranges:
            for cp in range(start, end + 1):
                ch = chr(cp)
                if is_emoji(ch):
                    continue
                if unicodedata.category(ch) in SKIP:
                    continue
                name = slug(unicodedata.name(ch, ""))
                if not name:
                    continue
                base = name
                i = 2
                while name in seen:
                    name = f"{base}_{i}"
                    i += 1
                seen.add(name)
                items.append({"char": ch, "name": name})
        out["collections"].append({"short_name": short, "title": title, "symbols": items})
        total += len(items)
        print(f"{short}: {len(items)}")

    for short, title, chars in EXTRA:
        items = []
        for ch in chars:
            if is_emoji(ch):
                continue
            if unicodedata.category(ch) in SKIP:
                continue
            name = slug(unicodedata.name(ch, ""))
            if not name:
                continue
            base = name
            i = 2
            while name in seen:
                name = f"{base}_{i}"
                i += 1
            seen.add(name)
            items.append({"char": ch, "name": name})
        out["collections"].append({"short_name": short, "title": title, "symbols": items})
        total += len(items)
        print(f"{short}: {len(items)}")

    OUT.write_text(
        json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )

    lang_en["text-symbols"] = {
        symbol["name"]: collect_aliases(symbol["name"])
        for collection in out["collections"]
        for symbol in collection["symbols"]
    }
    LANG_EN.parent.mkdir(parents=True, exist_ok=True)
    LANG_EN.write_text(
        json.dumps(lang_en, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"ИТОГО: {total}")


if __name__ == "__main__":
    main()
