#!/usr/bin/env python3
"""Сборка src/data/kaomoji.json: японские текстовые смайлики по коллекциям.

Данные курируются прямо в этом скрипте: сеть не используется. Формат
совпадает с text-symbols.json, поэтому реестр читает каомодзи тем же кодом,
что и текстовые символы. Алиасы живут отдельно — в src/data/lang/{en,ru}.json.

Запуск:
    python3 tools/build_kaomoji.py
"""

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "data" / "kaomoji.json"

# Длинные каомодзи не влезают в ячейку сетки даже с уменьшенным шрифтом.
MAX_CHARS = 18
NAME_RE = re.compile(r"^[a-z0-9_]+$")

# Самые ходовые каомодзи: включены по умолчанию. Остальные отключены
# и в настройках свёрнуты, пока пользователь их не раскроет.
DEFAULT_ENABLED = {
    "angry",
    "annoyed",
    "bear",
    "blush",
    "bunny",
    "cat",
    "celebrate",
    "coffee",
    "cry",
    "dog",
    "embarrassed",
    "excited",
    "fight",
    "finger_guns",
    "furious",
    "give",
    "grin",
    "gun",
    "happy",
    "heart_eyes",
    "heartbroken",
    "hug",
    "hungry",
    "in_love",
    "jaw_drop",
    "kiss",
    "lenny",
    "ok",
    "party",
    "rage",
    "sad",
    "shock",
    "shocked",
    "shrug",
    "shrug_gloomy",
    "shrug_whatever",
    "shy",
    "sleepy",
    "smirk",
    "sniper",
    "soft_content",
    "sparkles",
    "stare",
    "surprised",
    "table_flip",
    "table_flip_cry",
    "table_restore",
    "tea",
    "tears",
    "wave",
    "yawn",
    "yay",
    "yummy",
    "zzz",
}

# (заголовок коллекции, [(каомодзи, имя)])
COLLECTIONS = [
    (
        "Радость",
        [
            ("(•ᴗ•)", "soft_content"),
            ("(＾▽＾)", "happy"),
            ("(^_^)", "smile"),
            ("(^-^)", "smile_soft"),
            ("(≧▽≦)", "excited"),
            ("(*^▽^*)", "grin"),
            ("(＾ω＾)", "cheerful"),
            ("(◕‿◕)", "cute_smile"),
            ("(｡◕‿◕｡)", "sweet_smile"),
            ("(✿◠‿◠)", "flower_smile"),
            ("ヽ(・∀・)ﾉ", "cheer"),
            ("＼(^o^)／", "yay"),
            ("＼(＾▽＾)／", "yay_wide"),
            ("(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧", "sparkle_joy"),
            ("(๑˃̵ᴗ˂̵)", "satisfied"),
            ("(^ω^)", "content"),
            ("(＠＾◡＾)", "pleased"),
            ("ヽ(o＾▽＾o)ノ", "happy_dance"),
            ("＼(≧▽≦)／", "excited_shout"),
            ("(´｡• ᵕ •｡`)", "cozy"),
            ("(◍•ᴗ•◍)", "warm_smile"),
            ("٩(◕‿◕)۶", "hooray"),
        ],
    ),
    (
        "Грусть",
        [
            ("(╥﹏╥)", "cry"),
            ("(｡•́︿•̀｡)", "sad"),
            ("(T_T)", "tears"),
            ("(;_;)", "cry_basic"),
            ("(ಥ_ಥ)", "sobbing"),
            ("(个_个)", "tearful"),
            ("(っ˘̩╭╮˘̩)っ", "lonely_cry"),
            ("(｡╯︵╰｡)", "weeping"),
            ("(╯︵╰,)", "sorrow"),
            ("(´；ω；`)", "wailing"),
            ("(っ- ‸ - ς)", "disappointed"),
            ("(◞‸◟)", "melancholy"),
            ("(｡•́︵•̀｡)", "upset"),
            ("(ಥ﹏ಥ)", "heartbroken"),
            ("(ノ_<。)", "hurt"),
            ("(｡T ω T｡)", "bawling"),
        ],
    ),
    (
        "Злость",
        [
            ("(╬ Ò﹏Ó)", "angry"),
            ("(＃`Д´)", "furious"),
            ("( ` ω ´ )", "annoyed"),
            ("ヽ(`Д´)ﾉ", "rage"),
            ("(＃＞＜)", "irritated"),
            ("(¬_¬)", "annoyed_side"),
            ("(；¬_¬)", "suspicious"),
            ("(눈_눈)", "judging"),
            ("(￣ヘ￣)", "grumpy"),
            ("(≖_≖ )", "unamused"),
            ("(・`ω´・)", "mad"),
            ("(＃￣ω￣)", "displeased"),
            ("(；￣Д￣)", "exasperated"),
            ("(¬､¬)", "distrust"),
        ],
    ),
    (
        "Любовь",
        [
            ("(♥ω♥*)", "in_love"),
            ("(´∀｀)♡", "love_smile"),
            ("(｡♥‿♥｡)", "heart_eyes"),
            ("(♡˙︶˙♡)", "sweet_love"),
            ("(づ￣ ³￣)づ", "kiss"),
            ("( ˘ ³˘)♥", "kiss_soft"),
            ("(っ˘з(˘⌣˘ )", "kiss_pair"),
            ("(´｡• ω •｡`)♡", "adoring"),
            ("♡( ◡‿◡ )", "loving"),
            ("(灬♥ω♥灬)", "blushing_love"),
            ("(っ˘ω˘ς )", "cuddle"),
            ("(づ｡◕‿‿◕｡)づ", "hug"),
            ("ʕっ•ᴥ•ʔっ", "hug_bear"),
            ("(◍•ᴗ•◍)❤", "loving_eyes"),
            ("(´♡‿♡`)", "lovestruck"),
            ("( ˘⌣˘)♡(˘⌣˘ )", "couple_love"),
        ],
    ),
    (
        "Удивление",
        [
            ("(⊙_⊙)", "surprised"),
            ("(°ロ°)", "shock"),
            ("(・o・)", "astonished"),
            ("(O_O)", "shocked"),
            ("(o_O)", "confused_shock"),
            ("(〇_ｏ)", "confused_what"),
            ("(◎_◎;)", "dizzy_shock"),
            ("(ﾟДﾟ)", "jaw_drop"),
            ("Σ(°△°|||)", "shock_sweat"),
            ("(⊙﹏⊙)", "worried_shock"),
            ("(゜ロ゜)", "stunned"),
            ("(O.O)", "wide_eyes"),
            ("(・◇・)", "puzzled"),
            ("ヽ(°〇°)ﾉ", "alarmed"),
            ("(ﾟοﾟ)", "speechless"),
            ("(๑•́ ヮ •̀๑)", "amazed"),
        ],
    ),
    (
        "Животные",
        [
            ("ʕ•ᴥ•ʔ", "bear"),
            ("ʕ￫ᴥ￩ʔ", "bear_side"),
            ("(=^･ω･^=)", "cat"),
            ("(=^･ｪ･^=)", "cat_alt"),
            ("(ΦωΦ)", "cat_eyes"),
            ("(=ＴェＴ=)", "crying_cat"),
            ("/ᐠ｡ꞈ｡ᐟ\\", "cat_small"),
            ("ฅ^•ﻌ•^ฅ", "cat_paws"),
            ("ᓚᘏᗢ", "cat_sitting"),
            ("U・ᴥ・U", "dog"),
            ("▽・ᴥ・▽", "dog_alt"),
            ("(・(ェ)・)", "bear_small"),
            ("ʕ•́ᴥ•̀ʔ", "bear_sad"),
            ("ʕ￩ᴥ￫ʔ", "bear_curious"),
            ("ʕ·ᴥ·ʔ", "bear_simple"),
            ("ʕ•ᴥ•ʔゝ☆", "bear_star"),
            ("(°ᴥ°)", "dog_surprised"),
            ("૮ ˶ᵔ ᵕ ᵔ˶ ა", "bunny"),
            ("૮₍ ˶•ᴗ•˶ ₎ა", "bunny_cute"),
            ("ʕ•ᴥ•ʔ/", "bear_wave"),
        ],
    ),
    (
        "Жесты",
        [
            ("(＾▽＾)ゞ", "salute"),
            ("(￣ω￣)ゞ", "salute_soft"),
            ("(ಠ_ಠ)", "stare"),
            ("(¬‿¬)", "smirk"),
            ("( ͡° ͜ʖ ͡°)", "lenny"),
            ("(⌐■_■)", "sunglasses"),
            ("( ´ ▽ ` )ﾉ", "wave"),
            ("(＾＾)ﾉ", "wave_soft"),
            ("(￣▽￣)ノ", "wave_casual"),
            ("(・ω・)ノ", "bye"),
            ("(ᵔᴥᵔ)", "ok"),
            ("(•‿•)", "polite_smile"),
            ("(◔_◔)", "side_eye"),
            ("(๑•̀ㅂ•́)و", "victory"),
            ("ᕦ(ò_óˇ)ᕤ", "determined"),
            ("(☞ﾟヮﾟ)☞", "point"),
            ("☜(ﾟヮﾟ☜)", "point_left"),
            ("(•̀ᴗ•́)و", "go"),
            ("(シ_ _)シ", "apologies"),
            ("m(_ _)m", "bow"),
            ("_φ(･_･", "write"),
            ("┬┴┬┴┤(･_├┬┴┬┴", "peek"),
        ],
    ),
    (
        "Стол-флип",
        [
            ("(╯°□°）╯︵ ┻━┻", "table_flip"),
            ("(ﾉಥ益ಥ)ﾉ彡┻━┻", "table_flip_cry"),
            ("┬─┬ノ( º _ ºノ)", "table_restore"),
            ("┬─┬ ノ( ゜-゜ノ)", "table_restore_2"),
            ("(╯°□°)╯︵ ┻━┻", "table_flip_alt"),
            ("(┛◉Д◉)┛彡┻━┻", "table_flip_shout"),
            ("┻━┻ ︵ヽ(`Д´)ﾉ︵ ┻━┻", "table_flip_double"),
        ],
    ),
    (
        "Пожимание плечами",
        [
            ("¯\\_(ツ)_/¯", "shrug"),
            ("¯\\_(シ)_/¯", "shrug_katakana"),
            ("¯\\_(⊙_ʖ⊙)_/¯", "shrug_lenny"),
            ("¯\\_ (ツ) _/¯", "shrug_spaced"),
            ("¯\\(°_o)/¯", "shrug_confused"),
            ("┐(´д`)┌", "shrug_sad"),
            ("┐(￣ヘ￣)┌", "shrug_annoyed"),
            ("┐(︶▽︶)┌", "shrug_happy"),
            ("╮(╯▽╰)╭", "shrug_whatever"),
            ("╮( ˘ ､ ˘ )╭", "shrug_calm"),
            ("╮(︶︿︶)╭", "shrug_gloomy"),
        ],
    ),
    (
        "Сон и усталость",
        [
            ("(－_－)", "sleepy"),
            ("(￣o￣)", "zzz"),
            ("(∪.∪ )...zzz", "sleep_dots"),
            ("(－ω－)", "sleepy_soft"),
            ("(´-ω-)zZ", "sleepy_soft_2"),
            ("( ˘ω˘ )", "sleeping"),
            ("(＿ ＿*) Z z Z", "deep_sleep"),
            ("(∪｡∪)｡｡｡zzz", "sleep_long"),
            ("(－。－)", "sleepy_face"),
            ("(￣ρ￣)", "drool"),
            ("(´〜｀)", "yawn"),
            ("(;-_-)", "sleepy_bored"),
            ("(´,_ゝ`)", "tired_smirk"),
            ("(￣▽￣)", "tired_smile"),
        ],
    ),
    (
        "Смущение",
        [
            ("(⁄ ⁄•⁄ω⁄•⁄ ⁄)", "embarrassed"),
            ("(///￣ ￣///)", "shy"),
            ("(｡>﹏<｡)", "shy_2"),
            ("(⁄ ⁄>⁄ ▽ ⁄<⁄ ⁄)", "flustered"),
            ("(灬º‿º灬)", "blush"),
            ("(*/ω＼*)", "shy_hide"),
            ("(｡･ω･｡)ﾉ♡", "shy_greet"),
            ("(´ω｀*)", "pleased_shy"),
            ("(๑´•.̫ • `๑)", "shy_cute"),
            ("(〃▽〃)", "bashful"),
        ],
    ),
    (
        "Бой и оружие",
        [
            ("(ง'̀-'́)ง", "fight"),
            ("(ง •̀_•́)ง", "fight_soft"),
            ("༼ つ ◕_◕ ༽つ", "give"),
            ("(☞ﾟ∀ﾟ)☞", "finger_guns"),
            ("(ง︡'-'︠)ง", "angry_fight"),
            ("(๑•̀ㅂ•́)و✧", "victory_star"),
            ("(ง ͠° ͟ل͜ ͡°)ง", "fight_intense"),
            ("(ﾉ≧∇≦)ﾉ ﾐ ┸━┸", "flip_small"),
            ("︻デ═一", "gun"),
            ("▄︻デ══━一", "sniper"),
            ("▄︻┻═┳一", "rifle"),
            ("╾━╤デ╦︻", "gun_scoped"),
            ("⌐╦╦═─", "gun_alt"),
            ("ᡕᠵデ气亠", "weapon"),
            ("︻╦╤─", "gun_short"),
            ("︻┳═一", "gun_long"),
            ("╦̵̵̿╤─", "gun_sight"),
            ("▄︻═デ┻┳═", "rifle_scoped"),
            ("▄︻═╦═══", "rifle_auto"),
            ("▄︻═════", "rifle_cannon"),
            ("▄︻芫══━一", "rifle_decor"),
        ],
    ),
    (
        "Еда и напитки",
        [
            ("(っ˘ڡ˘ς)", "yummy"),
            ("(๑´ڡ`๑)", "delicious"),
            ("(￣﹃￣)", "hungry"),
            ("( ˘▽˘)っ♨", "tea"),
            ("( ^▽^)っ旦", "coffee"),
            ("( ˘ڡ˘ )", "tasty"),
            ("(๑ᵔ⤙ᵔ๑)", "snack"),
            ("( ˶ˆᗜˆ˵ )", "nom"),
        ],
    ),
    (
        "Праздник",
        [
            ("(๑˃ᴗ˂)ﻭ", "party"),
            ("ヽ(＾Д＾)ﾉ", "party_hard"),
            ("＼(๑^ᴗ^๑)／", "celebrate"),
            ("✧◝(⁰▿⁰)◜✧", "sparkles"),
            ("(ﾉ´ヮ`)ﾉ*: ･ﾟ", "confetti"),
            ("ヽ(*⌒▽⌒*)ﾉ", "festival"),
            ("٩(｡•́‿•̀｡)۶", "hooray_2"),
            ("ヽ(>∀<☆)ノ", "star_cheer"),
        ],
    ),
]


def validate() -> None:
    seen_names: dict[str, str] = {}
    seen_chars: dict[str, str] = {}
    total = 0

    for title, entries in COLLECTIONS:
        if not entries:
            raise ValueError(f"Коллекция «{title}» пустая")

        for char, name in entries:
            total += 1

            if not char:
                raise ValueError(f"{title}/{name}: пустой char")
            if len(char) > MAX_CHARS:
                raise ValueError(f"{title}/{name}: char длиной {len(char)} > {MAX_CHARS}")
            if not NAME_RE.fullmatch(name):
                raise ValueError(f"{title}: имя «{name}» должно быть ascii-слагом")
            if name in seen_names:
                raise ValueError(f"Дублируется имя «{name}»: {seen_names[name]} и {title}")
            if char in seen_chars:
                raise ValueError(f"Дублируется каомодзи «{char}»: {seen_chars[char]} и {title}")

            seen_names[name] = title
            seen_chars[char] = title

    if total < 150:
        raise ValueError(f"Слишком мало каомодзи: {total} < 150")

    missing = DEFAULT_ENABLED - set(seen_names)
    if missing:
        raise ValueError(f"Неизвестные defaultEnabled: {sorted(missing)}")

    for title, entries in COLLECTIONS:
        enabled = sum(1 for _, name in entries if name in DEFAULT_ENABLED)
        if not 1 <= enabled <= 5:
            raise ValueError(
                f"В коллекции «{title}» включено по умолчанию {enabled}, нужно 1–5"
            )

    print(f"Проверено каомодзи: {total}, включено по умолчанию: {len(DEFAULT_ENABLED)}")


def build() -> None:
    payload = {
        "version": 1,
        "defaultEnabled": sorted(DEFAULT_ENABLED),
        "collections": [
            {
                "title": title,
                "symbols": [{"char": char, "name": name} for char, name in entries],
            }
            for title, entries in COLLECTIONS
        ],
    }

    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Записано: {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    validate()
    build()
