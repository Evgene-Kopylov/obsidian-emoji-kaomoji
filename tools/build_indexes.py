#!/usr/bin/env python3
"""Сборка index.json для коллекций эмодзи.

Скрипт читает картинки из emoji_collections/<коллекция>/, подставляет алиасы
из таблиц ниже и пишет index.json рядом с картинками. Сеть не используется.

Запуск: python3 tools/build_indexes.py [--dry-run]
"""

from __future__ import annotations

import argparse
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
COLLECTIONS_DIR = os.path.join(ROOT, "emoji_collections")
IMAGE_EXTENSIONS = {".webp", ".png", ".gif", ".jpg", ".jpeg", ".svg", ".avif"}
CYRILLIC_RE = re.compile(r"[а-яё]")

COLLECTIONS = {
	"AnimalIcons": "Animal Icons",
	"AvatarsEmoji": "Avatars",
	"DarkVibeEmoji": "Dark Vibes",
	"GameIcons": "Game Icons",
	"HDAdaptive": "HD & Adaptive",
	"HalloweenIcons": "Halloween Icons",
	"LogosEmoji": "Logos",
	"LogosStickers": "Logo Stickers",
	"MarketplaceEmoji": "Marketplace",
	"MarketplacesEmoji": "Marketplaces",
	"MasksEmoji": "Masks Emoji",
	"MovieIcons": "Movie Icons",
	"officialhqd": "HQD",
	"logoskirnel": "Logos (Kirnel)",
	"pochta_normal": "Почта России",
}

# Категорийные алиасы для всех эмодзи коллекции: по ним коллекцию находят
# по общей теме (например, `:игра` находит эмодзи из GameIcons).
COLLECTION_ALIASES = {
	"AnimalIcons": ["животное", "животные", "animal", "animals"],
	"AvatarsEmoji": ["аватар", "аватары", "avatar", "avatars"],
	"DarkVibeEmoji": ["тёмный", "тёмная", "dark", "vibe", "vibes"],
	"GameIcons": ["игра", "игры", "игровой", "видеоигра", "game", "games", "gaming"],
	"HDAdaptive": ["hd", "адаптивный"],
	"HalloweenIcons": ["хэллоуин", "halloween"],
	"LogosEmoji": ["логотип", "лого", "logo", "logos"],
	"LogosStickers": ["логотип", "лого", "стикер", "стикеры", "logo", "sticker"],
	"MarketplaceEmoji": ["маркетплейс", "marketplace"],
	"MarketplacesEmoji": ["маркетплейс", "маркетплейсы", "marketplace", "marketplaces"],
	"MasksEmoji": ["маска", "маски", "mask", "masks"],
	"MovieIcons": ["фильм", "кино", "movie", "movies", "cinema"],
	"officialhqd": ["hqd", "вейп"],
	"logoskirnel": ["логотип", "лого", "kirnel"],
	"pochta_normal": ["почта", "россия", "почта россии"],
}

# Целиком монохромные коллекции: чёрный рисунок на прозрачном фоне.
# В тёмной теме плагин инвертирует такие картинки в белый.
MONOCHROME = {
	"AnimalIcons": "black",
	"AvatarsEmoji": "black",
	"DarkVibeEmoji": "black",
	"GameIcons": "black",
	"HDAdaptive": "black",
	"HalloweenIcons": "black",
	"MasksEmoji": "black",
	"MovieIcons": "black",
}

# Отдельные файлы в цветных коллекциях: stem -> тон.
# "none" — явно не инвертировать (цветная картинка внутри чёрной коллекции).
MONOCHROME_FILES = {
	"DarkVibeEmoji": {
		"black_bird_2": "none",
		"cherries": "none",
		"fire_3": "none",
		"no_one_under_eighteen": "none",
		"rabbit": "none",
		"seedling": "none",
		"star_4": "none",
		"wing_3": "none",
		"yin_yang": "none",
	},
	"HDAdaptive": {
		"paw_prints_3": "none",
		"wolf": "none",
	},
	"logoskirnel": {
		"logoskirnel_005": "black",
		"logoskirnel_025": "black",
		"logoskirnel_094": "black",
		"logoskirnel_116": "black",
		"logoskirnel_140": "black",
		"logoskirnel_150": "black",
		"logoskirnel_197": "black",
		"logoskirnel_199": "black",
	},
	"officialhqd": {
		"officialhqd_008": "black",
		"officialhqd_009": "black",
	},
	"LogosStickers": {
		"avengers": "black",
		"black_spikes": "black",
		"playstation": "black",
		"superman": "black",
		"wwe": "black",
	},
}

# Коллекция -> {stem: [алиасы]}.
ALIASES: dict[str, dict[str, list[str]]] = {
	"AvatarsEmoji": {
		"paw_prints": ["лапа", "лапки", "следы", "отпечатки лап"],
		"two-hump_camel": ["верблюд", "двугорбый верблюд"],
		"rhinoceros": ["носорог"],
		"hippopotamus": ["бегемот", "гиппопотам"],
		"rooster": ["петух", "курица"],
		"ewe": ["овца", "ягнёнок"],
		"honeybee": ["пчела", "пчёлка"],
		"lady_beetle": ["божья коровка"],
		"tropical_fish": ["тропическая рыба", "рыбка"],
		"dragon_face": ["дракон", "морда дракона"],
		"horse_face": ["лошадь", "конь", "морда лошади"],
		"monkey_face": ["обезьяна", "мартышка"],
		"paw_prints_big": ["лапа", "лапки", "следы"],
		"polar_bear": ["белый медведь", "полярный медведь"],
		"mammoth": ["мамонт"],
	},
	"HalloweenIcons": {
		"jack-o-lantern": ["тыква", "фонарь из тыквы", "хэллоуин"],
		"skull_and_crossbones": ["череп и кости", "смерть"],
		"black_cat": ["чёрный кот", "черная кошка"],
		"crescent_moon": ["полумесяц", "луна"],
		"crystal_ball": ["хрустальный шар", "предсказание"],
		"pot_of_food": ["котёл", "котел", "зелье"],
		"smiling_face_with_horns": ["чёртик", "чертик", "дьявол"],
		"man_vampire": ["вампир", "дракула"],
		"woman_mage": ["ведьма", "волшебница", "маг"],
		"maple_leaf": ["кленовый лист", "осень"],
		"top_hat": ["цилиндр", "шляпа"],
		"teddy_bear": ["мишка", "плюшевый медведь"],
		"headstone": ["надгробие", "могила"],
		"coffin": ["гроб"],
		"castle": ["замок"],
		"lollipop": ["леденец", "конфета"],
		"candy": ["конфета", "сладость"],
		"candle": ["свеча"],
		"axe": ["топор"],
		"spider_web": ["паутина"],
		"spider": ["паук"],
		"black_bird": ["чёрная птица", "ворон"],
		"bat": ["летучая мышь"],
		"eye": ["глаз", "око"],
		"star": ["звезда"],
		"ghost": ["призрак", "приведение"],
		"skull": ["череп"],
		"zombie": ["зомби"],
		"kitchen_knife": ["нож"],
		"grinning_face": ["ухмылка", "улыбка"],
	},
	"LogosEmoji": {
		"telegram": ["телеграм", "телега", "тг"],
		"instagram": ["инстаграм", "инста"],
		"facebook": ["фейсбук", "фб"],
		"youtube": ["ютуб"],
		"youtube_music": ["ютуб музыка", "ютуб мьюзик"],
		"whatsapp": ["ватсап", "вотсап", "ватсапп"],
		"viber": ["вайбер"],
		"twitter": ["твиттер"],
		"threads": ["тредс", "threads"],
		"tiktok": ["тикток"],
		"snapchat": ["снапчат"],
		"google": ["гугл"],
		"google_drive": ["гугл диск", "диск"],
		"google_maps": ["гугл карты", "карты"],
		"google_photos": ["гугл фото"],
		"google_play": ["гугл плей", "плей маркет"],
		"google_classroom": ["гугл класс"],
		"google_ads": ["гугл реклама"],
		"gmail": ["гмейл", "почта гугл"],
		"apple": ["эппл", "яблоко"],
		"apple_music": ["эппл музыка"],
		"app_store": ["эппл стор", "магазин приложений"],
		"microsoft": ["майкрософт"],
		"windows": ["виндовс", "окна"],
		"windows_11": ["виндовс 11"],
		"android": ["андроид"],
		"chrome": ["хром", "гугл хром"],
		"firefox": ["фаерфокс", "лиса"],
		"opera": ["опера"],
		"edge": ["эдж", "edge"],
		"safari": ["сафари"],
		"xiaomi": ["сяоми", "ксиоми"],
		"macos": ["макос", "мак"],
		"github": ["гитхаб", "гатхаб"],
		"gitlab": ["гитлаб"],
		"openai": ["опен иай", "опенай"],
		"chatgpt": ["чатгпт", "чат gpt"],
		"figma": ["фигма"],
		"photoshop": ["фотошоп"],
		"illustrator": ["иллюстратор"],
		"premiere": ["премьер", "премьера"],
		"after_effects": ["афтер эффектс", "эфффекты"],
		"audition": ["аудишн"],
		"lightroom": ["лайтрум"],
		"media_encoder": ["медиа энкодер"],
		"steam": ["стим"],
		"discord": ["дискорд"],
		"twitch": ["твитч"],
		"spotify": ["спотифай"],
		"netflix": ["нетфликс"],
		"patreon": ["патреон"],
		"paypal": ["пейпал"],
		"visa": ["виза", "карта visa"],
		"mastercard": ["мастеркард", "карта"],
		"bitcoin": ["биткоин", "биткойн", "бтс"],
		"ethereum": ["эфириум", "эфир"],
		"litecoin": ["лайткоин"],
		"tether": ["тетер", "юсдт"],
		"binance": ["бинанс"],
		"coinbase": ["коинбейс"],
		"olx": ["олх", "olx"],
		"ozon": ["озон"],
		"wildberries": ["вайлдберриз", "вайлдберрис"],
		"wildberries_old": ["старый вайлдберриз"],
		"joom": ["джум"],
		"prom": ["пром"],
		"atb": ["атб"],
		"maxim": ["максим"],
		"diia": ["дия", "дія"],
		"mono": ["моно", "monobank"],
		"mcdonalds": ["макдональдс", "мак"],
		"kfc": ["кфс"],
		"burger_king": ["бургер кинг"],
		"uber": ["убер"],
		"kakaotalk": ["какао", "какаоталк"],
		"bilibili": ["билибо"],
		"xiaohongshu": ["сяохуншу"],
		"tumblr": ["тамблер"],
		"reddit": ["реддит"],
		"pinterest": ["пинтерест"],
		"soundcloud": ["саундклауд"],
		"vimeo": ["вимео"],
		"skype": ["скайп"],
		"zoom": ["зум"],
		"messenger": ["мессенджер"],
		"signal": ["сигнал"],
		"vodafone": ["водафон"],
		"xbox": ["иксбокс"],
		"tron": ["трон"],
		"pornhub": ["порнхаб"],
		"ebay": ["ибей"],
		"x": ["икс", "твиттер икс"],
	},
	"logoskirnel": {
		"russian_post": ["почта", "почта россии", "russian post", "pochta rossii", "почтовое отделение"],
	},
	"DarkVibeEmoji": {
		"cherry_blossom": ["сакура", "вишнёвый цвет"],
		"folded_hands": ["сложенные руки", "намасте"],
		"no_one_under_eighteen": ["18+", "взрослый контент"],
	},
	"HDAdaptive": {
		"artist_palette": ["палитра художника", "палитра"],
		"four_o_clock": ["четыре часа"],
		"gem_stone": ["драгоценный камень", "самоцвет"],
		"head_shaking_vertically": ["кивок"],
		"high_voltage": ["высокое напряжение"],
		"index_pointing_up": ["указательный палец вверх"],
		"keycap_7": ["семёрка", "цифра 7"],
		"nazar_amulet": ["оберег", "назар"],
		"radio_button": ["переключатель"],
		"revolving_hearts": ["сердечки"],
		"sewing_needle": ["игла"],
		"shaved_ice": ["мороженое"],
		"speaking_head": ["говорящая голова"],
		"tear-off_calendar": ["отрывной календарь"],
		"no_one_under_eighteen": ["18+", "взрослый контент"],
	},
	"LogosStickers": {
		"facebook": ["фейсбук", "фб"],
		"instagram": ["инстаграм", "инста"],
		"google_plus": ["гугл плюс"],
		"twitch": ["твитч"],
		"nike": ["найк"],
		"playstation": ["плейстейшен", "пс"],
		"psg": ["псж", "пари сен жермен"],
		"wwe": ["вве", "реслинг"],
		"superman": ["супермен"],
		"avengers": ["мстители", "марвел"],
		"golden_state_warriors": ["голден стейт", "воины"],
		"red_dragon": ["красный дракон"],
		"virgin": ["вирджин"],
		"serie_a": ["серия а", "футбол"],
	},
	"MarketplaceEmoji": {
		"fire_extinguisher": ["огнетушитель", "пожар"],
		"ribbon": ["лента", "бант"],
		"shopping_bags": ["пакеты", "сумки", "шопинг"],
		"shopping_cart": ["тележка", "корзина", "покупки"],
	},
	"pochta_normal": {
		"ballot_box_with_ballot": ["урна для голосования", "бюллетень", "выборы"],
		"closed_mailbox_with_lowered_flag": ["почтовый ящик", "закрытый ящик"],
		"closed_mailbox_with_raised_flag": ["почтовый ящик", "письмо"],
		"inbox_tray": ["входящие", "лоток"],
		"incoming_envelope": ["входящее письмо", "письмо"],
		"japanese_post_office": ["почта россии", "почтовое отделение", "почта"],
		"open_mailbox_with_lowered_flag": ["открытый ящик", "почтовый ящик"],
		"open_mailbox_with_raised_flag": ["открытый ящик", "почта"],
		"outbox_tray": ["исходящие", "лоток"],
		"post_office": ["почта россии", "почтовое отделение", "почта"],
	},
	"MasksEmoji": {
		"face_with_tears_of_joy": ["смеюсь до слёз", "смех", "слёзы"],
		"face_screaming_in_fear": ["крик", "ужас", "страх"],
		"face_with_crossed-out_eyes": ["мёртвый", "без сознания", "крестики"],
		"face_with_raised_eyebrow": ["поднятая бровь", "скепсис"],
		"face_with_tongue": ["язык", "дразнится"],
		"smiling_face_with_sunglasses": ["очки", "крутой", "солнечные очки"],
		"smiling_face_with_horns": ["чёртик", "чертик", "дьявол"],
		"slightly_frowning_face": ["грусть", "недовольство"],
		"slightly_smiling_face": ["лёгкая улыбка", "улыбка"],
		"grinning_face": ["ухмылка", "улыбка"],
		"grinning_cat": ["кот", "кошка", "ухмылка"],
		"angry_face": ["злость", "гнев"],
		"neutral_face": ["нейтральное лицо", "без эмоций"],
		"unamused_face": ["недовольство", "скепсис"],
		"winking_face": ["подмигивание"],
		"sleeping_face": ["сон", "спит"],
		"sneezing_face": ["чихание", "простуда"],
		"hushed_face": ["удивление", "шок"],
		"baby": ["младенец", "ребёнок"],
		"robot": ["робот"],
		"biohazard": ["биохазард", "опасность"],
		"motorcycle": ["мотоцикл"],
		"man_swimming": ["пловец", "плавание"],
		"musical_notes": ["ноты", "музыка"],
		"eye": ["глаз", "око"],
	},
	"MovieIcons": {
		"T-Rex": ["динозавр", "тираннозавр", "тирекс"],
		"ZZZ": ["сон", "спит", "zzz"],
		"alien": ["пришелец", "чужой", "инопланетянин"],
		"alien_monster": ["монстр", "чужой"],
		"atom_symbol": ["атом", "наука"],
		"billed_cap": ["кепка", "бейсболка"],
		"bow_and_arrow": ["лук и стрелы", "лук", "стрелы"],
		"chocolate_bar": ["шоколад", "шоколадка"],
		"clapper_board": ["хлопушка", "кино", "съёмки"],
		"clown_face": ["клоун"],
		"coin": ["монета", "деньги"],
		"cowboy_hat_face": ["ковбой", "шляпа"],
		"cross_mark": ["крестик", "нет"],
		"crossed_swords": ["скрещённые мечи", "мечи", "бой"],
		"crown": ["корона"],
		"desert": ["пустыня"],
		"desert_island": ["необитаемый остров", "остров"],
		"evergreen_tree": ["ёлка", "елка", "дерево"],
		"face_with_spiral_eyes": ["головокружение", "спираль в глазах"],
		"flying_saucer": ["нло", "летающая тарелка"],
		"game_die": ["кубик", "игральная кость"],
		"globe_with_meridians": ["глобус", "земля"],
		"goblin": ["гоблин"],
		"kitchen_knife": ["нож"],
		"mage": ["маг", "волшебник"],
		"magic_wand": ["волшебная палочка"],
		"man_detective": ["детектив", "сыщик"],
		"man_judge": ["судья"],
		"man_police_officer": ["полицейский", "мент", "коп"],
		"man_superhero": ["супергерой"],
		"man_zombie": ["зомби"],
		"milky_way": ["млечный путь", "космос", "галактика"],
		"nail_polish": ["лак для ногтей", "маникюр"],
		"peace_symbol": ["пацифик", "мир"],
		"person_in_suit_levitating": ["левитация", "человек в костюме"],
		"ring": ["кольцо", "перстень"],
		"ringed_planet": ["планета", "сатурн", "космос"],
		"robot": ["робот"],
		"rocket": ["ракета"],
		"star": ["звезда"],
		"syringe": ["шприц", "укол"],
		"tangerine": ["мандарин", "апельсин"],
		"test_tube": ["пробирка", "наука"],
		"trumpet": ["труба", "горн"],
		"video_game": ["джойстик", "геймпад", "игра"],
		"vulcan_salute": ["вулканский салют", "приветствие", "спок"],
		"water_pistol": ["водяной пистолет", "брызгалка"],
		"woman_student": ["студентка", "учёба"],
		"woman_superhero": ["супергероиня"],
	},
}

# Переименование файлов: коллекция -> {старое имя без расширения: (новое имя, алиасы)}.
RENAMES: dict[str, dict[str, tuple[str, list[str]]]] = {
	"GameIcons": {
		"gameicons_001": ("half_life", ["half life", "halflife", "лямбда", "халф лайф"]),
		"gameicons_002": ("pinwheel", ["pinwheel", "вертушка", "сюрикен", "звезда"]),
		"gameicons_003": ("angle_circle", ["угол", "круг", "swoosh"]),
		"gameicons_004": ("dragon_crest", ["дракон", "герб", "crest"]),
		"gameicons_005": ("alien_face", ["чужой", "пришелец", "инопланетянин"]),
		"gameicons_006": ("w_shield", ["щит", "буква w"]),
		"gameicons_007": ("lion_head", ["лев", "львиная голова"]),
		"gameicons_008": ("keyhole_crest", ["замочная скважина", "ключ", "keyhole"]),
		"gameicons_009": ("spiral_shield", ["спираль", "щит", "солнце"]),
		"gameicons_010": ("cut_glyph", ["глиф", "руны", "символ"]),
		"gameicons_011": ("winged_warrior", ["воин", "крылья"]),
		"gameicons_012": ("eagle_head", ["орёл", "орел"]),
		"gameicons_013": ("flame_spiral", ["пламя", "огонь"]),
		"gameicons_014": ("d_shield", ["щит", "буква d"]),
		"gameicons_015": ("orbit_ring", ["орбита", "кольцо"]),
		"gameicons_016": ("double_arc", ["арка", "дуга"]),
		"gameicons_017": ("f_box", ["буква f", "квадрат"]),
		"gameicons_018": ("crown_hexagon", ["корона", "шестиугольник"]),
		"gameicons_019": ("t_hexagon", ["буква t", "шестиугольник"]),
		"gameicons_020": ("modern_warfare", ["modern warfare", "mw", "call of duty", "кол оф дьюти", "война"]),
		"gameicons_021": ("sniper", ["снайпер", "стрелок", "shooter"]),
		"gameicons_022": ("hand_grip", ["рука", "хватка", "контроллер", "геймпад"]),
		"gameicons_023": ("t_circle", ["круг", "крест", "буква t"]),
		"gameicons_024": ("gothic_u", ["unreal", "анрил", "буква u", "готика"]),
		"gameicons_025": (None, []),
		"gameicons_026": ("hourglass_badge", ["песочные часы", "таймер"]),
		"gameicons_027": ("claw_marks", ["когти", "царапины"]),
		"gameicons_028": ("h_cross", ["буква h", "крест"]),
		"gameicons_029": ("skull_circles", ["череп", "skull"]),
		"gameicons_030": ("slash_box", ["слэш", "разрез", "квадрат"]),
		"gameicons_031": ("l_circle", ["буква l", "круг"]),
		"gameicons_032": ("a_triangle", ["буква a", "треугольник", "apex"]),
		"gameicons_033": ("dragon_circle", ["mortal kombat", "мортал комбат", "дракон"]),
		"gameicons_034": ("sf_monogram", ["street fighter", "стрит файтер"]),
		"gameicons_035": ("tree_circle", ["дерево", "круг"]),
		"gameicons_036": ("asterisk", ["звёздочка", "снежинка", "звездочка"]),
		"gameicons_037": ("folded_planes", ["треугольники", "сгибы"]),
		"gameicons_038": ("a_circle", ["буква a", "круг"]),
		"gameicons_039": ("eagle_crest", ["двуглавый орёл", "герб", "орел"]),
		"gameicons_040": ("skull_badge", ["череп", "значок"]),
		"gameicons_041": ("assassin_creed", ["assassin's creed", "ассасин", "кредо"]),
		"gameicons_042": ("clown_face", ["клоун"]),
		"gameicons_043": ("hand_print", ["ладонь", "отпечаток"]),
		"gameicons_044": ("spear_shield", ["щит", "копьё", "копье"]),
		"gameicons_045": ("sekiro", ["секиро", "смерть", "иероглиф"]),
		"gameicons_046": ("w_circle", ["буква w", "круг"]),
		"gameicons_047": ("wolf_head", ["волк", "ведьмак", "witcher"]),
		"gameicons_048": ("winged_sigil", ["крылья", "знак", "сигил"]),
		"gameicons_049": ("winged_skull", ["warhammer", "вархаммер", "крылья", "череп"]),
		"gameicons_050": (None, []),
		"gameicons_051": ("tent_stars", ["палатка", "шатёр", "шатер", "звёзды"]),
		"gameicons_052": ("eye_circle", ["глаз", "око", "watch dogs"]),
		"gameicons_053": ("omega", ["god of war", "бог войны", "омега"]),
		"gameicons_054": ("three_circles", ["три круга", "biohazard", "биохазард"]),
		"gameicons_055": ("bloody_hand", ["кровавая рука", "кровь", "ладонь"]),
		"gameicons_056": ("spider", ["паук"]),
		"gameicons_057": ("windmill", ["мельница", "пропеллер"]),
		"gameicons_058": ("controller_glyph", ["контроллер", "джойстик", "диск"]),
		"gameicons_059": ("monster_head", ["монстр", "морда"]),
		"gameicons_060": ("pacman", ["пакман", "пак-мен"]),
		"gameicons_061": ("flame_circle", ["пламя", "огонь", "листья"]),
		"gameicons_062": ("oni_mask", ["маска они", "демон", "маска"]),
		"gameicons_063": ("wide_eyes_face", ["череп", "сова", "owl", "большие глаза"]),
		"gameicons_064": ("monkey_cap", ["обезьяна", "мартышка"]),
		"gameicons_065": ("bull_head", ["бык", "голова быка"]),
		"gameicons_066": ("king_ghost", ["призрак", "король", "буу"]),
		"gameicons_067": ("crowned_skull", ["череп", "корона"]),
		"gameicons_068": ("helmet_eye", ["шлем", "глаз"]),
		"gameicons_069": ("shield_eagle", ["щит", "орёл", "герб", "орел"]),
		"gameicons_070": ("among_us", ["among us", "амонас", "предатель"]),
		"gameicons_071": ("eye_crest", ["глаз", "око", "герб"]),
		"gameicons_072": ("triforce", ["zelda", "зельда", "трифорс"]),
		"gameicons_073": ("mushroom", ["mario", "марио", "гриб"]),
		"gameicons_074": ("donkey_kong", ["донки конг", "обезьяна"]),
		"gameicons_075": (None, []),
		"gameicons_076": ("skull_shield", ["череп", "щит", "звёзды"]),
		"gameicons_077": ("c_hexagon", ["шестиугольник", "буква c"]),
		"gameicons_078": ("a_arrow", ["буква a", "стрелка"]),
		"gameicons_079": ("doom", ["дум"]),
		"gameicons_080": ("radiation", ["радиация", "знак радиации"]),
		"gameicons_081": ("sailboat", ["парусник", "лодка"]),
		"gameicons_082": ("u_shape", ["буква u", "фигура"]),
		"gameicons_083": ("abstract_s", ["буква s", "абстракция"]),
		"gameicons_084": ("ball_swoosh", ["мяч", "планета"]),
		"gameicons_085": ("gta_vi", ["gta 6", "grand theft auto", "гта 6"]),
		"gameicons_086": ("gran_turismo", ["gran turismo", "гран туризмо", "гонки"]),
		"gameicons_087": ("speed_stripes", ["скорость", "полосы", "гонки"]),
		"gameicons_088": ("n_slash", ["буква n", "слэш"]),
		"gameicons_089": ("insect_face", ["жук", "насекомое", "богомол"]),
		"gameicons_090": ("three_rings", ["кольца", "три круга"]),
		"gameicons_091": ("dragon_curl", ["дракон"]),
		"gameicons_092": ("compass_star", ["компас", "звезда"]),
		"gameicons_093": ("figure_gate", ["человек", "фигура", "портал"]),
		"gameicons_094": ("shades_profile", ["очки", "профиль", "лицо"]),
		"gameicons_095": ("flame_heart", ["пламя", "сердце", "огонь"]),
		"gameicons_096": ("gryphon_shield", ["грифон", "щит", "герб"]),
		"gameicons_097": ("horned_bug", ["жук", "рога", "насекомое"]),
		"gameicons_098": ("one_c", ["1с", "1c", "франчайзи"]),
		"gameicons_099": ("thunder_m", ["буква m", "молния", "гром"]),
		"gameicons_100": (None, []),
	},
}

# Слова, которых нет в словаре животных из AnimalIcons.
RU_WORDS: dict[str, str] = {
	# животные и части тела
	"cat": "кошка",
	"cow": "корова",
	"deer": "олень",
	"duck": "утка",
	"eagle": "орёл",
	"ewe": "овца",
	"feather": "перо",
	"fly": "муха",
	"horse": "лошадь",
	"monkey": "обезьяна",
	"rabbit": "кролик",
	"rooster": "петух",
	"snake": "змея",
	"dragon": "дракон",
	"paw": "лапа",
	"prints": "следы",
	"camel": "верблюд",
	"hump": "горб",
	"two": "два",
	"polar": "полярный",
	"bear": "медведь",
	"rhino": "носорог",
	"rhinoceros": "носорог",
	"hippo": "бегемот",
	"hippopotamus": "бегемот",
	"mammoth": "мамонт",
	"turkey": "индюк",
	"tropical": "тропический",
	# лицо и эмоции
	"face": "лицо",
	"smiling": "улыбка",
	"slightly": "слегка",
	"smile": "улыбка",
	"grinning": "ухмылка",
	"angry": "злость",
	"neutral": "нейтральный",
	"unamused": "недовольный",
	"winking": "подмигивание",
	"sleeping": "сон",
	"sneezing": "чихание",
	"hushed": "удивление",
	"frowning": "хмурый",
	"raised": "поднятый",
	"eyebrow": "бровь",
	"tears": "слёзы",
	"joy": "радость",
	"tongue": "язык",
	"horns": "рога",
	"sunglasses": "солнечные очки",
	"crossed": "перечёркнутый",
	"eyes": "глаза",
	"eye": "глаз",
	"screaming": "крик",
	"fear": "страх",
	"spiral": "спираль",
	"baby": "младенец",
	"robot": "робот",
	"clown": "клоун",
	"zombie": "зомби",
	"skull": "череп",
	"crossbones": "кости",
	"ghost": "призрак",
	"monster": "монстр",
	"alien": "пришелец",
	"vampire": "вампир",
	"mage": "маг",
	"goblin": "гоблин",
	"superhero": "супергерой",
	"detective": "детектив",
	"judge": "судья",
	"police": "полицейский",
	"officer": "офицер",
	"student": "студентка",
	"person": "человек",
	"suit": "костюм",
	"levitating": "левитация",
	"vulcan": "вулканский",
	"salute": "салют",
	"zzz": "сон",
	"man": "человек",
	"woman": "женщина",
	"swimming": "плавание",
	"biohazard": "биохазард",
	# предметы
	"axe": "топор",
	"candle": "свеча",
	"candy": "конфета",
	"castle": "замок",
	"coffin": "гроб",
	"crescent": "полумесяц",
	"moon": "луна",
	"crystal": "хрусталь",
	"ball": "шар",
	"headstone": "надгробие",
	"jack": "тыква",
	"lantern": "фонарь",
	"lollipop": "леденец",
	"maple": "кленовый",
	"leaf": "лист",
	"pot": "котёл",
	"food": "еда",
	"teddy": "плюшевый",
	"top": "цилиндр",
	"hat": "шляпа",
	"kitchen": "кухонный",
	"knife": "нож",
	"web": "паутина",
	"spider": "паук",
	"bat": "летучая мышь",
	"star": "звезда",
	"atom": "атом",
	"symbol": "символ",
	"billed": "кепка",
	"cap": "кепка",
	"black": "чёрный",
	"bird": "птица",
	"bow": "лук",
	"arrow": "стрела",
	"chocolate": "шоколад",
	"bar": "батончик",
	"clapper": "хлопушка",
	"board": "доска",
	"coin": "монета",
	"cowboy": "ковбой",
	"cross": "крест",
	"mark": "метка",
	"swords": "мечи",
	"crown": "корона",
	"desert": "пустыня",
	"island": "остров",
	"evergreen": "ёлка",
	"tree": "дерево",
	"flying": "летающий",
	"saucer": "тарелка",
	"game": "игра",
	"die": "кубик",
	"globe": "глобус",
	"meridians": "меридианы",
	"hammer": "молот",
	"magic": "волшебный",
	"wand": "палочка",
	"milky": "млечный",
	"way": "путь",
	"motorcycle": "мотоцикл",
	"nail": "ноготь",
	"polish": "лак",
	"peace": "мир",
	"planet": "планета",
	"ringed": "окольцованный",
	"ring": "кольцо",
	"rocket": "ракета",
	"syringe": "шприц",
	"tangerine": "мандарин",
	"telephone": "телефон",
	"television": "телевизор",
	"test": "пробный",
	"tube": "пробирка",
	"trumpet": "труба",
	"umbrella": "зонт",
	"video": "видео",
	"pistol": "пистолет",
	"water": "вода",
	"wheel": "колесо",
	"shopping": "покупки",
	"bags": "сумки",
	"cart": "тележка",
	"fire": "огонь",
	"extinguisher": "огнетушитель",
	"ribbon": "лента",
	"ballot": "бюллетень",
	"box": "ящик",
	"mailbox": "почтовый ящик",
	"closed": "закрытый",
	"open": "открытый",
	"lowered": "опущенный",
	"flag": "флаг",
	"inbox": "входящие",
	"outbox": "исходящие",
	"tray": "лоток",
	"incoming": "входящее",
	"envelope": "письмо",
	"japanese": "японский",
	"post": "почта",
	"office": "отделение",
	# логотипы
	"music": "музыка",
	"store": "магазин",
	"app": "приложение",
	"drive": "диск",
	"maps": "карты",
	"photos": "фото",
	"play": "плей",
	"ads": "реклама",
	"classroom": "класс",
	"market": "маркет",
	"black_hourglass": "чёрные очки",
	"chat": "чат",
	"bubble": "пузырь",
	"blue": "синий",
	"red": "красный",
	"green": "зелёный",
	"yellow": "жёлтый",
	"purple": "фиолетовый",
	"teal": "бирюзовый",
	"orange": "оранжевый",
	"white": "белый",
	"pink": "розовый",
	"rainbow": "радуга",
	"heart": "сердце",
	"hexagon": "шестиугольник",
	"spikes": "шипы",
	"wings": "крылья",
	"neon": "неон",
	"emblem": "эмблема",
	"shape": "фигура",
	"swirl": "завиток",
	"arrows": "стрелки",
	"drop": "капля",
	"loops": "петли",
	"tools": "инструменты",
	"shield": "щит",
	"ring": "кольцо",
	"diamond": "ромб",
	"flame": "пламя",
	"bolt": "молния",
	"checkerboard": "шахматная доска",
	"smiley": "смайлик",
	"creature": "существо",
	"balloon": "шар",
	"donut": "пончик",
	"care": "уход",
	"pet": "питомец",
	"old": "старый",
	"state": "штат",
	"warriors": "воины",
	"golden": "золотой",
	"plus": "плюс",
	# Dark Vibes и HD & Adaptive
	"artist": "художник",
	"palette": "палитра",
	"carpentry": "столярный",
	"saw": "пила",
	"chain": "цепь",
	"chains": "цепи",
	"cherry": "вишня",
	"cherries": "черешня",
	"blossom": "цветение",
	"collision": "столкновение",
	"copyright": "копирайт",
	"cyclone": "циклон",
	"dagger": "кинжал",
	"dizzy": "головокружение",
	"folded": "сложенные",
	"hands": "руки",
	"footprints": "следы",
	"four": "четыре",
	"clock": "часы",
	"gem": "драгоценный",
	"stone": "камень",
	"head": "голова",
	"shaking": "тряска",
	"vertically": "вертикально",
	"high": "высокий",
	"voltage": "напряжение",
	"index": "указательный",
	"pointing": "указывающий",
	"up": "вверх",
	"keycap": "клавиша",
	"locked": "закрыто",
	"mirror": "зеркало",
	"moai": "моаи",
	"mouth": "рот",
	"musical": "музыкальный",
	"notes": "ноты",
	"score": "партитура",
	"nazar": "оберег",
	"amulet": "амулет",
	"ogre": "огр",
	"oncoming": "встречный",
	"fist": "кулак",
	"pick": "кирка",
	"prince": "принц",
	"prohibited": "запрещено",
	"radio": "радио",
	"button": "кнопка",
	"revolving": "вращающиеся",
	"hearts": "сердца",
	"rose": "роза",
	"seedling": "росток",
	"sewing": "шитьё",
	"needle": "игла",
	"shaved": "бритый",
	"ice": "лёд",
	"sparkles": "блёстки",
	"speaking": "говорящий",
	"sun": "солнце",
	"sunflower": "подсолнух",
	"calendar": "календарь",
	"warning": "предупреждение",
	"wing": "крыло",
	"yin": "инь",
	"yang": "ян",
}

# Транслитерация брендов, у которых нет явного русского алиаса.
TRANSLIT_RULES = [
	("shch", "щ"),
	("sch", "щ"),
	("zh", "ж"),
	("kh", "х"),
	("ts", "ц"),
	("ch", "ч"),
	("sh", "ш"),
	("ya", "я"),
	("yu", "ю"),
	("yo", "ё"),
	("ye", "е"),
	("ph", "ф"),
	("th", "т"),
	("ck", "к"),
	("oo", "у"),
	("ee", "и"),
	("ea", "и"),
	("ai", "эй"),
	("ay", "эй"),
	("ou", "ау"),
]

TRANSLIT_CHARS = {
	"a": "а",
	"b": "б",
	"c": "к",
	"d": "д",
	"e": "е",
	"f": "ф",
	"g": "г",
	"h": "х",
	"i": "и",
	"j": "дж",
	"k": "к",
	"l": "л",
	"m": "м",
	"n": "н",
	"o": "о",
	"p": "п",
	"q": "к",
	"r": "р",
	"s": "с",
	"t": "т",
	"u": "у",
	"v": "в",
	"w": "в",
	"x": "кс",
	"y": "и",
	"z": "з",
}


def transliterate(word: str) -> str:
	out = []
	i = 0
	while i < len(word):
		chunk = word[i : i + 4].lower()
		for rule, value in TRANSLIT_RULES:
			if chunk.startswith(rule):
				out.append(value)
				i += len(rule)
				break
		else:
			out.append(TRANSLIT_CHARS.get(word[i].lower(), word[i]))
			i += 1
	return "".join(out)


def humanize(stem: str) -> str:
	return re.sub(r"[_\-]+", " ", stem).strip()


def load_animal_aliases() -> dict[str, list[str]]:
	"""Алиасы из готового AnimalIcons/index.json: stem -> полный список."""
	path = os.path.join(COLLECTIONS_DIR, "AnimalIcons", "index.json")
	if not os.path.exists(path):
		return {}
	with open(path, encoding="utf-8") as handle:
		data = json.load(handle)

	by_key: dict[str, list[str]] = {}
	for entry in data.get("emojis", []):
		stem = os.path.splitext(entry["file"])[0]
		aliases = [alias for alias in entry.get("aliases", []) if isinstance(alias, str)]
		for key in [stem, *aliases]:
			by_key.setdefault(key.lower(), aliases)
	return by_key


def russian_for(stem: str, animal_aliases: dict[str, list[str]]) -> list[str]:
	candidates = [stem.lower()]
	base = re.sub(r"_\d+$", "", stem).lower()
	if base not in candidates:
		candidates.append(base)

	for candidate in candidates:
		if candidate in animal_aliases:
			return [a for a in animal_aliases[candidate] if CYRILLIC_RE.search(a)]
		if candidate in RU_WORDS:
			return [RU_WORDS[candidate]]

	words = re.split(r"[^a-zа-я0-9]+", candidate)
	result = []
	for word in words:
		if not word:
			continue
		if CYRILLIC_RE.search(word):
			result.append(word)
		elif word in animal_aliases:
			result.extend(a for a in animal_aliases[word] if CYRILLIC_RE.search(a))
		elif word in RU_WORDS:
			result.append(RU_WORDS[word])
	return result


def build_aliases(collection: str, stem: str, override: list[str], animal_aliases: dict[str, list[str]]) -> list[str]:
	aliases = [stem, humanize(stem)]
	aliases.extend(override)

	for key in (stem, re.sub(r"_\d+$", "", stem)):
		aliases.extend(ALIASES.get(collection, {}).get(key, []))
		aliases.extend(animal_aliases.get(key.lower(), []))

	if collection in ("LogosEmoji", "LogosStickers", "logoskirnel", "MarketplacesEmoji", "officialhqd"):
		aliases.append("логотип")

	aliases.extend(COLLECTION_ALIASES.get(collection, []))

	aliases.extend(russian_for(stem, animal_aliases))

	# Бренды без явного русского алиаса получают транслитерацию.
	if (
		collection in ("LogosEmoji", "LogosStickers", "logoskirnel", "MarketplacesEmoji", "officialhqd")
		and stem not in ALIASES.get(collection, {})
		and "_" not in stem
		and "-" not in stem
	):
		aliases.append(transliterate(stem))

	seen = set()
	result = []
	for alias in aliases:
		alias = alias.strip()
		key = alias.lower()
		if not alias or key in seen:
			continue
		seen.add(key)
		result.append(alias)
	return result


def is_animated(path: str) -> bool:
	"""Настоящая анимация — больше одного кадра ANMF.

	У статичных файлов из Telegram контейнер тоже с ANIM, но кадр один;
	считаем кадры по RIFF-чанкам — Pillow для этого не нужен.
	"""
	if os.path.splitext(path)[1].lower() != ".webp":
		return False

	try:
		with open(path, "rb") as handle:
			data = handle.read()
	except OSError:
		return False

	if len(data) < 12 or data[:4] != b"RIFF" or data[8:12] != b"WEBP":
		return False

	offset = 12
	frames = 0
	while offset + 8 <= len(data):
		fourcc = data[offset : offset + 4]
		size = int.from_bytes(data[offset + 4 : offset + 8], "little")
		if fourcc == b"ANMF":
			frames += 1
			if frames > 1:
				return True
		offset += 8 + size + (size & 1)

	return False


def collection_images(path: str) -> list[str]:
	return sorted(
		name
		for name in os.listdir(path)
		if os.path.splitext(name)[1].lower() in IMAGE_EXTENSIONS and name.lower() != "overview.png"
	)


def apply_renames(collection: str, path: str, dry_run: bool) -> dict[str, str]:
	"""Переименовывает файлы по таблице RENAMES. Возвращает карту старых имён."""
	renames = RENAMES.get(collection, {})
	mapping: dict[str, str] = {}
	if not renames:
		return mapping

	for name in collection_images(path):
		stem, ext = os.path.splitext(name)
		plan = renames.get(stem)
		if plan is None:
			continue
		new_stem, _ = plan
		if new_stem is None:
			continue
		new_name = new_stem + ext
		if new_name == name:
			continue
		if os.path.exists(os.path.join(path, new_name)):
			print(f"  ! {collection}: {new_name} уже существует, пропускаю {name}")
			continue
		if not dry_run:
			os.rename(os.path.join(path, name), os.path.join(path, new_name))
		mapping[name] = new_name
	return mapping


def format_index(collection: str, title: str, entries: list[dict], monochrome: str | None) -> str:
	"""Компактный формат: одна запись эмодзи на строку, удобно читать в diff."""
	lines = [
		"{",
		'  "version": 1,',
		f'  "short_name": {json.dumps(collection, ensure_ascii=False)},',
		f'  "title": {json.dumps(title, ensure_ascii=False)},',
	]
	if monochrome:
		lines.append(f'  "monochrome": {json.dumps(monochrome)},')
	lines.append('  "emojis": [')
	for position, entry in enumerate(entries):
		parts = [f'"file": {json.dumps(entry["file"], ensure_ascii=False)}']
		if "animated" in entry:
			parts.append('"animated": true')
		if "monochrome" in entry:
			parts.append(f'"monochrome": {json.dumps(entry["monochrome"])}')
		parts.append(f'"aliases": {json.dumps(entry["aliases"], ensure_ascii=False)}')
		line = "    { " + ", ".join(parts) + " }"
		if position < len(entries) - 1:
			line += ","
		lines.append(line)
	lines.extend(["  ]", "}", ""])
	return "\n".join(lines)


def build_collection(collection: str, title: str, animal_aliases, dry_run: bool) -> None:
	path = os.path.join(COLLECTIONS_DIR, collection)
	if not os.path.isdir(path):
		print(f"  ! {collection}: папки нет, пропускаю")
		return

	renamed = apply_renames(collection, path, dry_run)
	back = {new: old for old, new in renamed.items()}

	# Карта работает и до переименования, и после: ключи — и старые, и новые имена.
	plan_by_stem: dict[str, tuple[str | None, list[str]]] = {}
	for old_stem, plan in RENAMES.get(collection, {}).items():
		plan_by_stem[old_stem] = plan
		if plan[0]:
			plan_by_stem[plan[0]] = plan

	entries = []
	skipped = 0
	for name in collection_images(path):
		stem, _ = os.path.splitext(name)
		if name in back:
			plan = plan_by_stem.get(os.path.splitext(back[name])[0])
		else:
			plan = plan_by_stem.get(stem)

		if plan is not None and plan[0] is None:
			skipped += 1
			continue

		override = plan[1] if plan else []
		entry = {"file": name, "aliases": build_aliases(collection, stem, override, animal_aliases)}

		if is_animated(os.path.join(path, name)):
			entry["animated"] = True

		tone = MONOCHROME_FILES.get(collection, {}).get(stem) or MONOCHROME.get(collection)
		if tone and tone != MONOCHROME.get(collection):
			entry["monochrome"] = tone

		entries.append(entry)

	if not dry_run:
		with open(os.path.join(path, "index.json"), "w", encoding="utf-8") as handle:
			handle.write(format_index(collection, title, entries, MONOCHROME.get(collection)))

	print(f"  {collection}: {len(entries)} записей (пропущено {skipped})")


def main() -> None:
	parser = argparse.ArgumentParser(description="Собрать index.json для коллекций эмодзи")
	parser.add_argument("--dry-run", action="store_true", help="ничего не писать на диск")
	args = parser.parse_args()

	animal_aliases = load_animal_aliases()
	print(f"Словарь животных: {len(animal_aliases)} ключей")

	for collection, title in COLLECTIONS.items():
		build_collection(collection, title, animal_aliases, args.dry_run)


if __name__ == "__main__":
	main()
