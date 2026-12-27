#!/usr/bin/env python3
"""Сборка src/data/kaomoji.json: японские текстовые смайлики по коллекциям.

Данные курируются прямо в этом скрипте: сеть не используется. Формат
совпадает с text-symbols.json, поэтому реестр читает каомодзи тем же кодом,
что и текстовые символы.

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

# (заголовок коллекции, [(каомодзи, имя, [алиасы])])
COLLECTIONS = [
    (
        "Радость",
        [
            ("(•ᴗ•)", "soft_content", ["smile", "улыбка", "спокойная радость", "довольный", "радость"]),
            ("(＾▽＾)", "happy", ["happy", "joy", "smile", "радость", "весело", "счастье"]),
            ("(^_^)", "smile", ["smile", "смайл", "улыбка", "улыбаюсь"]),
            ("(^-^)", "smile_soft", ["smile soft", "мягкая улыбка", "добрая улыбка"]),
            ("(≧▽≦)", "excited", ["excited", "восторг", "восторженный", "рад"]),
            ("(*^▽^*)", "grin", ["grin", "широкая улыбка", "ухмыляюсь"]),
            ("(＾ω＾)", "cheerful", ["cheerful", "весёлый", "бодрый"]),
            ("(◕‿◕)", "cute_smile", ["cute", "милый", "милая улыбка"]),
            ("(｡◕‿◕｡)", "sweet_smile", ["sweet", "нежная улыбка", "умиление"]),
            ("(✿◠‿◠)", "flower_smile", ["flower", "цветочек", "цветочная улыбка"]),
            ("ヽ(・∀・)ﾉ", "cheer", ["cheer", "ура", "ликование"]),
            ("＼(^o^)／", "yay", ["yay", "ура", "победа", "happy"]),
            ("＼(＾▽＾)／", "yay_wide", ["yay wide", "ура", "уря", "победа", "радость"]),
            ("(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧", "sparkle_joy", ["sparkle", "искры", "восторг", "магия"]),
            ("(๑˃̵ᴗ˂̵)", "satisfied", ["satisfied", "доволен", "кайф"]),
            ("(^ω^)", "content", ["content", "довольный", "спокойная радость"]),
            ("(＠＾◡＾)", "pleased", ["pleased", "приятно", "польщён"]),
            ("ヽ(o＾▽＾o)ノ", "happy_dance", ["dance", "танец", "танцую", "радость"]),
            ("＼(≧▽≦)／", "excited_shout", ["excited shout", "кричу от радости", "восторг"]),
            ("(´｡• ᵕ •｡`)", "cozy", ["cozy", "уютно", "тепло"]),
            ("(◍•ᴗ•◍)", "warm_smile", ["warm", "тёплая улыбка", "приятно"]),
            ("٩(◕‿◕)۶", "hooray", ["hooray", "ура", "здорово"]),
        ],
    ),
    (
        "Грусть",
        [
            ("(╥﹏╥)", "cry", ["cry", "плачу", "слёзы", "грусть", "sad"]),
            ("(｡•́︿•̀｡)", "sad", ["sad", "грустный", "печаль", "расстроен"]),
            ("(T_T)", "tears", ["tears", "слёзы", "рыдаю"]),
            ("(;_;)", "cry_basic", ["cry basic", "плачу", "слёзы"]),
            ("(ಥ_ಥ)", "sobbing", ["sobbing", "рыдаю", "слёзы"]),
            ("(个_个)", "tearful", ["tearful", "слёзки", "расстроен"]),
            ("(っ˘̩╭╮˘̩)っ", "lonely_cry", ["lonely", "одиноко", "плачу"]),
            ("(｡╯︵╰｡)", "weeping", ["weeping", "рыдаю", "горе"]),
            ("(╯︵╰,)", "sorrow", ["sorrow", "горе", "печаль"]),
            ("(´；ω；`)", "wailing", ["wailing", "вою", "рыдаю"]),
            ("(っ- ‸ - ς)", "disappointed", ["disappointed", "разочарован", "обидно"]),
            ("(◞‸◟)", "melancholy", ["melancholy", "меланхолия", "тоска"]),
            ("(｡•́︵•̀｡)", "upset", ["upset", "расстроен", "обижен"]),
            ("(ಥ﹏ಥ)", "heartbroken", ["heartbroken", "разбитое сердце", "больно"]),
            ("(ノ_<。)", "hurt", ["hurt", "больно", "обида"]),
            ("(｡T ω T｡)", "bawling", ["bawling", "реву", "слёзы"]),
        ],
    ),
    (
        "Злость",
        [
            ("(╬ Ò﹏Ó)", "angry", ["angry", "злость", "злой", "ярость"]),
            ("(＃`Д´)", "furious", ["furious", "в бешенстве", "злой"]),
            ("( ` ω ´ )", "annoyed", ["annoyed", "раздражён", "недоволен"]),
            ("ヽ(`Д´)ﾉ", "rage", ["rage", "ярость", "злость", "крик"]),
            ("(＃＞＜)", "irritated", ["irritated", "раздражение", "бесит"]),
            ("(¬_¬)", "annoyed_side", ["side eye", "косой взгляд", "недоволен"]),
            ("(；¬_¬)", "suspicious", ["suspicious", "подозрение", "сомнение"]),
            ("(눈_눈)", "judging", ["judging", "осуждаю", "неодобрение"]),
            ("(￣ヘ￣)", "grumpy", ["grumpy", "ворчун", "недоволен"]),
            ("(≖_≖ )", "unamused", ["unamused", "не впечатлён", "скепсис"]),
            ("(・`ω´・)", "mad", ["mad", "злой", "сердит"]),
            ("(＃￣ω￣)", "displeased", ["displeased", "недовольство", "раздражён"]),
            ("(；￣Д￣)", "exasperated", ["exasperated", "взбешён", "устал от этого"]),
            ("(¬､¬)", "distrust", ["distrust", "недоверие", "подозрение"]),
        ],
    ),
    (
        "Любовь",
        [
            ("(♥ω♥*)", "in_love", ["love", "влюблён", "любовь", "сердце"]),
            ("(´∀｀)♡", "love_smile", ["love smile", "влюблённая улыбка", "любовь"]),
            ("(｡♥‿♥｡)", "heart_eyes", ["heart eyes", "глаза-сердечки", "влюблён"]),
            ("(♡˙︶˙♡)", "sweet_love", ["sweet love", "нежная любовь", "мило"]),
            ("(づ￣ ³￣)づ", "kiss", ["kiss", "поцелуй", "целую"]),
            ("( ˘ ³˘)♥", "kiss_soft", ["kiss soft", "воздушный поцелуй", "целую"]),
            ("(っ˘з(˘⌣˘ )", "kiss_pair", ["kiss pair", "пара целуется", "любовь"]),
            ("(´｡• ω •｡`)♡", "adoring", ["adoring", "обожаю", "умиление"]),
            ("♡( ◡‿◡ )", "loving", ["loving", "любящий", "нежность"]),
            ("(灬♥ω♥灬)", "blushing_love", ["blushing love", "смущённая любовь", "влюблён"]),
            ("(っ˘ω˘ς )", "cuddle", ["cuddle", "обнимаю", "нежность"]),
            ("(づ｡◕‿‿◕｡)づ", "hug", ["hug", "обнять", "объятия", "обнимаю"]),
            ("ʕっ•ᴥ•ʔっ", "hug_bear", ["bear hug", "медвежьи объятия", "обнять"]),
            ("(◍•ᴗ•◍)❤", "loving_eyes", ["loving eyes", "влюблённые глаза", "любовь"]),
            ("(´♡‿♡`)", "lovestruck", ["lovestruck", "сражён любовью", "влюблён"]),
            ("( ˘⌣˘)♡(˘⌣˘ )", "couple_love", ["couple", "пара", "любовь"]),
        ],
    ),
    (
        "Удивление",
        [
            ("(⊙_⊙)", "surprised", ["surprised", "удивление", "удивлён", "wow"]),
            ("(°ロ°)", "shock", ["shock", "шок", "ошеломлён"]),
            ("(・o・)", "astonished", ["astonished", "изумлён", "удивлён"]),
            ("(O_O)", "shocked", ["shocked", "шок", "глаза по пять копеек"]),
            ("(o_O)", "confused_shock", ["confused", "непонятно", "шок"]),
            ("(〇_ｏ)", "confused_what", ["confused what", "че", "что", "непонятно", "не понимаю"]),
            ("(◎_◎;)", "dizzy_shock", ["dizzy", "голова кругом", "шок"]),
            ("(ﾟДﾟ)", "jaw_drop", ["jaw drop", "челюсть отпала", "шок"]),
            ("Σ(°△°|||)", "shock_sweat", ["shock sweat", "шок", "пот"]),
            ("(⊙﹏⊙)", "worried_shock", ["worried shock", "испуган", "шок"]),
            ("(゜ロ゜)", "stunned", ["stunned", "ошеломлён", "остолбенел"]),
            ("(O.O)", "wide_eyes", ["wide eyes", "большие глаза", "удивлён"]),
            ("(・◇・)", "puzzled", ["puzzled", "озадачен", "непонятно"]),
            ("ヽ(°〇°)ﾉ", "alarmed", ["alarmed", "тревога", "паника"]),
            ("(ﾟοﾟ)", "speechless", ["speechless", "нет слов", "удивлён"]),
            ("(๑•́ ヮ •̀๑)", "amazed", ["amazed", "изумление", "вау"]),
        ],
    ),
    (
        "Животные",
        [
            ("ʕ•ᴥ•ʔ", "bear", ["bear", "медведь", "мишка"]),
            ("ʕ￫ᴥ￩ʔ", "bear_side", ["bear side", "медведь", "мишка"]),
            ("(=^･ω･^=)", "cat", ["cat", "кошка", "кот", "котик", "kitty"]),
            ("(=^･ｪ･^=)", "cat_alt", ["cat alt", "кошка", "кот"]),
            ("(ΦωΦ)", "cat_eyes", ["cat eyes", "кошачьи глаза", "кошка"]),
            ("(=ＴェＴ=)", "crying_cat", ["crying cat", "плачущий кот", "кошка"]),
            ("/ᐠ｡ꞈ｡ᐟ\\", "cat_small", ["small cat", "маленькая кошка", "котик"]),
            ("ฅ^•ﻌ•^ฅ", "cat_paws", ["cat paws", "кошачьи лапки", "кошка"]),
            ("ᓚᘏᗢ", "cat_sitting", ["sitting cat", "сидящая кошка", "кошка"]),
            ("U・ᴥ・U", "dog", ["dog", "собака", "пёс", "пёсик"]),
            ("▽・ᴥ・▽", "dog_alt", ["dog alt", "собака", "пёс"]),
            ("(・(ェ)・)", "bear_small", ["small bear", "медвежонок", "медведь"]),
            ("ʕ•́ᴥ•̀ʔ", "bear_sad", ["sad bear", "грустный медведь", "мишка"]),
            ("ʕ￩ᴥ￫ʔ", "bear_curious", ["curious bear", "любопытный медведь", "мишка"]),
            ("ʕ·ᴥ·ʔ", "bear_simple", ["simple bear", "медведь", "мишка"]),
            ("ʕ•ᴥ•ʔゝ☆", "bear_star", ["star bear", "медведь со звездой", "мишка"]),
            ("(°ᴥ°)", "dog_surprised", ["surprised dog", "удивлённая собака", "пёс"]),
            ("૮ ˶ᵔ ᵕ ᵔ˶ ა", "bunny", ["bunny", "заяц", "кролик", "зайка"]),
            ("૮₍ ˶•ᴗ•˶ ₎ა", "bunny_cute", ["cute bunny", "милый зайка", "кролик"]),
            ("ʕ•ᴥ•ʔ/", "bear_wave", ["bear wave", "медведь машет", "привет"]),
        ],
    ),
    (
        "Жесты",
        [
            ("(＾▽＾)ゞ", "salute", ["salute", "честь", "салют"]),
            ("(￣ω￣)ゞ", "salute_soft", ["salute soft", "честь", "слушаюсь"]),
            ("(ಠ_ಠ)", "stare", ["stare", "пристальный взгляд", "неодобрение"]),
            ("(¬‿¬)", "smirk", ["smirk", "ухмылка", "хитро"]),
            ("( ͡° ͜ʖ ͡°)", "lenny", ["lenny", "ленни", "смайл"]),
            ("(⌐■_■)", "sunglasses", ["sunglasses", "очки", "крутой", "cool"]),
            ("( ´ ▽ ` )ﾉ", "wave", ["wave", "привет", "пока", "машу"]),
            ("(＾＾)ﾉ", "wave_soft", ["wave soft", "привет", "машу"]),
            ("(￣▽￣)ノ", "wave_casual", ["wave casual", "привет", "пока"]),
            ("(・ω・)ノ", "bye", ["bye", "пока", "до свидания"]),
            ("(ᵔᴥᵔ)", "ok", ["ok", "ок", "хорошо", "okay"]),
            ("(•‿•)", "polite_smile", ["polite", "вежливая улыбка", "приятно"]),
            ("(◔_◔)", "side_eye", ["side eye", "косой взгляд", "сомнение"]),
            ("(๑•̀ㅂ•́)و", "victory", ["victory", "победа", "да", "yes"]),
            ("ᕦ(ò_óˇ)ᕤ", "determined", ["determined", "решимость", "настроен"]),
            ("(☞ﾟヮﾟ)☞", "point", ["point", "указываю", "вот"]),
            ("☜(ﾟヮﾟ☜)", "point_left", ["point left", "указываю влево", "вот"]),
            ("(•̀ᴗ•́)و", "go", ["go", "вперёд", "погнали"]),
            ("(シ_ _)シ", "apologies", ["apologies", "извини", "прости", "sorry"]),
            ("m(_ _)m", "bow", ["bow", "поклон", "спасибо", "благодарю"]),
            ("_φ(･_･", "write", ["write", "пишу", "записываю"]),
            ("┬┴┬┴┤(･_├┬┴┬┴", "peek", ["peek", "подглядываю", "выглядываю"]),
        ],
    ),
    (
        "Стол-флип",
        [
            ("(╯°□°）╯︵ ┻━┻", "table_flip", ["table flip", "стол-флип", "перевернуть стол", "ярость"]),
            ("(ﾉಥ益ಥ)ﾉ彡┻━┻", "table_flip_cry", ["table flip cry", "перевернуть стол", "плачу и злюсь"]),
            ("┬─┬ノ( º _ ºノ)", "table_restore", ["table restore", "вернуть стол", "спокойно"]),
            ("┬─┬ ノ( ゜-゜ノ)", "table_restore_2", ["restore table", "вернуть стол", "порядок"]),
            ("(╯°□°)╯︵ ┻━┻", "table_flip_alt", ["table flip alt", "перевернуть стол", "ярость"]),
            ("(┛◉Д◉)┛彡┻━┻", "table_flip_shout", ["table flip shout", "перевернуть стол", "крик"]),
            ("┻━┻ ︵ヽ(`Д´)ﾉ︵ ┻━┻", "table_flip_double", ["double flip", "два стола", "ярость"]),
        ],
    ),
    (
        "Пожимание плечами",
        [
            ("¯\\_(ツ)_/¯", "shrug", ["shrug", "пожимаю плечами", "не знаю", "пох"]),
            ("¯\\_(シ)_/¯", "shrug_katakana", ["shrug katakana", "не знаю", "пох"]),
            ("¯\\_(⊙_ʖ⊙)_/¯", "shrug_lenny", ["shrug lenny", "не знаю", "пох"]),
            ("¯\\_ (ツ) _/¯", "shrug_spaced", ["shrug spaced", "не знаю", "пох"]),
            ("¯\\(°_o)/¯", "shrug_confused", ["confused shrug", "не понимаю", "пох"]),
            ("┐(´д`)┌", "shrug_sad", ["sad shrug", "пожимаю плечами", "не знаю"]),
            ("┐(￣ヘ￣)┌", "shrug_annoyed", ["annoyed shrug", "не знаю", "пох"]),
            ("┐(︶▽︶)┌", "shrug_happy", ["happy shrug", "не знаю", "пох"]),
            ("╮(╯▽╰)╭", "shrug_whatever", ["whatever", "всё равно", "пох"]),
            ("╮( ˘ ､ ˘ )╭", "shrug_calm", ["calm shrug", "спокойно", "всё равно"]),
            ("╮(︶︿︶)╭", "shrug_gloomy", ["gloomy shrug", "грустно", "не знаю", "пох"]),
        ],
    ),
    (
        "Сон и усталость",
        [
            ("(－_－)", "sleepy", ["sleepy", "сон", "спать", "устал", "zzz"]),
            ("(￣o￣)", "zzz", ["zzz", "сплю", "сон"]),
            ("(∪.∪ )...zzz", "sleep_dots", ["sleep dots", "сплю", "сон"]),
            ("(－ω－)", "sleepy_soft", ["sleepy soft", "сонный", "спать"]),
            ("(´-ω-)zZ", "sleepy_soft_2", ["sleepy zzz", "сонный", "сплю"]),
            ("( ˘ω˘ )", "sleeping", ["sleeping", "сплю", "сон"]),
            ("(＿ ＿*) Z z Z", "deep_sleep", ["deep sleep", "глубокий сон", "сплю"]),
            ("(∪｡∪)｡｡｡zzz", "sleep_long", ["sleep long", "сплю", "сон"]),
            ("(－。－)", "sleepy_face", ["sleepy face", "сонный", "устал"]),
            ("(￣ρ￣)", "drool", ["drool", "слюни", "сплю"]),
            ("(´〜｀)", "yawn", ["yawn", "зеваю", "сонный"]),
            ("(;-_-)", "sleepy_bored", ["bored sleepy", "скучно", "сонно"]),
            ("(´,_ゝ`)", "tired_smirk", ["tired smirk", "устал", "ухмылка"]),
            ("(￣▽￣)", "tired_smile", ["tired smile", "устал", "улыбаюсь"]),
        ],
    ),
    (
        "Смущение",
        [
            ("(⁄ ⁄•⁄ω⁄•⁄ ⁄)", "embarrassed", ["embarrassed", "смущение", "стыдно", "shy"]),
            ("(///￣ ￣///)", "shy", ["shy", "стесняюсь", "смущение"]),
            ("(｡>﹏<｡)", "shy_2", ["shy 2", "стесняюсь", "смущение"]),
            ("(⁄ ⁄>⁄ ▽ ⁄<⁄ ⁄)", "flustered", ["flustered", "раскраснелся", "смущение"]),
            ("(灬º‿º灬)", "blush", ["blush", "румянец", "смущение"]),
            ("(*/ω＼*)", "shy_hide", ["hide", "прячу лицо", "стесняюсь"]),
            ("(｡･ω･｡)ﾉ♡", "shy_greet", ["shy greet", "стеснительное приветствие", "привет"]),
            ("(´ω｀*)", "pleased_shy", ["pleased shy", "довольно смущён", "смущение"]),
            ("(๑´•.̫ • `๑)", "shy_cute", ["cute shy", "милое смущение", "стесняюсь"]),
            ("(〃▽〃)", "bashful", ["bashful", "застенчивый", "смущение"]),
        ],
    ),
    (
        "Бой и оружие",
        [
            ("(ง'̀-'́)ง", "fight", ["fight", "драка", "бой", "подерись"]),
            ("(ง •̀_•́)ง", "fight_soft", ["fight soft", "драка", "настроен"]),
            ("༼ つ ◕_◕ ༽つ", "give", ["give", "дай", "протягиваю"]),
            ("(☞ﾟ∀ﾟ)☞", "finger_guns", ["finger guns", "пистолеты", "пиу"]),
            ("(ง︡'-'︠)ง", "angry_fight", ["angry fight", "злая драка", "злюсь"]),
            ("(๑•̀ㅂ•́)و✧", "victory_star", ["victory star", "победа", "звезда"]),
            ("(ง ͠° ͟ل͜ ͡°)ง", "fight_intense", ["intense fight", "серьёзная драка", "ярость"]),
            ("(ﾉ≧∇≦)ﾉ ﾐ ┸━┸", "flip_small", ["flip small", "перевернуть стол", "ярость"]),
            ("︻デ═一", "gun", ["gun", "ружьё", "ружье", "автомат", "оружие"]),
            ("▄︻デ══━一", "sniper", ["sniper", "снайпер", "винтовка", "ружьё", "ружье"]),
            ("▄︻┻═┳一", "rifle", ["rifle", "винтовка", "ружьё", "ружье", "автомат"]),
            ("╾━╤デ╦︻", "gun_scoped", ["scoped gun", "прицел", "ружьё", "ружье", "автомат"]),
            ("⌐╦╦═─", "gun_alt", ["gun alt", "ружьё", "ружье", "автомат"]),
            ("ᡕᠵデ气亠", "weapon", ["weapon", "оружие", "автомат", "ружьё", "ружье"]),
            ("︻╦╤─", "gun_short", ["short gun", "пистолет", "ружьё", "ружье", "оружие"]),
            ("︻┳═一", "gun_long", ["long gun", "винтовка", "ружьё", "ружье", "автомат"]),
            ("╦̵̵̿╤─", "gun_sight", ["gun sight", "прицел", "ружьё", "ружье", "оружие"]),
            ("▄︻═デ┻┳═", "rifle_scoped", ["scoped rifle", "винтовка", "ружьё", "ружье", "автомат"]),
            ("▄︻═╦═══", "rifle_auto", ["auto rifle", "автомат", "ружьё", "ружье", "оружие"]),
            ("▄︻═════", "rifle_cannon", ["cannon", "пушка", "ружьё", "ружье", "оружие"]),
            ("▄︻芫══━一", "rifle_decor", ["decor rifle", "винтовка", "ружьё", "ружье", "автомат"]),
        ],
    ),
    (
        "Еда и напитки",
        [
            ("(っ˘ڡ˘ς)", "yummy", ["yummy", "вкусно", "еда", "ням"]),
            ("(๑´ڡ`๑)", "delicious", ["delicious", "вкусно", "объедение"]),
            ("(￣﹃￣)", "hungry", ["hungry", "голодный", "хочу есть"]),
            ("( ˘▽˘)っ♨", "tea", ["tea", "чай", "чаёк"]),
            ("( ^▽^)っ旦", "coffee", ["coffee", "кофе", "кофеёк"]),
            ("( ˘ڡ˘ )", "tasty", ["tasty", "вкусно", "смакую"]),
            ("(๑ᵔ⤙ᵔ๑)", "snack", ["snack", "перекус", "вкусно"]),
            ("( ˶ˆᗜˆ˵ )", "nom", ["nom", "ням", "ем"]),
        ],
    ),
    (
        "Праздник",
        [
            ("(๑˃ᴗ˂)ﻭ", "party", ["party", "праздник", "вечеринка"]),
            ("ヽ(＾Д＾)ﾉ", "party_hard", ["party hard", "праздник", "веселье"]),
            ("＼(๑^ᴗ^๑)／", "celebrate", ["celebrate", "праздную", "ура"]),
            ("✧◝(⁰▿⁰)◜✧", "sparkles", ["sparkles", "искры", "сияние"]),
            ("(ﾉ´ヮ`)ﾉ*: ･ﾟ", "confetti", ["confetti", "конфетти", "праздник"]),
            ("ヽ(*⌒▽⌒*)ﾉ", "festival", ["festival", "фестиваль", "веселье"]),
            ("٩(｡•́‿•̀｡)۶", "hooray_2", ["hooray 2", "ура", "радость"]),
            ("ヽ(>∀<☆)ノ", "star_cheer", ["star cheer", "звёздное ура", "радость"]),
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

        for char, name, aliases in entries:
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
            if not aliases:
                raise ValueError(f"{title}/{name}: нет алиасов")

            seen_names[name] = title
            seen_chars[char] = title

            seen_aliases: set[str] = set()
            for alias in aliases:
                if not alias or alias != alias.strip():
                    raise ValueError(f"{title}/{name}: пустой или необрезанный алиас «{alias}»")
                key = alias.casefold()
                if key in seen_aliases:
                    raise ValueError(f"{title}/{name}: дублируется алиас «{alias}»")
                seen_aliases.add(key)

    if total < 150:
        raise ValueError(f"Слишком мало каомодзи: {total} < 150")

    missing = DEFAULT_ENABLED - set(seen_names)
    if missing:
        raise ValueError(f"Неизвестные defaultEnabled: {sorted(missing)}")

    for title, entries in COLLECTIONS:
        enabled = sum(1 for _, name, _ in entries if name in DEFAULT_ENABLED)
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
                "symbols": [
                    {"char": char, "name": name, "aliases": aliases}
                    for char, name, aliases in entries
                ],
            }
            for title, entries in COLLECTIONS
        ],
    }

    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Записано: {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    validate()
    build()
