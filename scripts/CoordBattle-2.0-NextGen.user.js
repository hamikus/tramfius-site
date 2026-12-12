// ==UserScript==
// @name         CoordBattle Smart-Edition (2.8)
// @namespace    https://tramfius.ru/
// @version      2.8.8
// @description  Ультра-компактный Smart-HUD для GanjaWars: точный ДЦ, радар замен (R/2), расчет модификаций (+дальность), чекбоксы чата (* / !*), актуальный каталог MAX/ПРЕДМАКС АРТ-вооружения (включая ноябрь 2026).
// @author       ziller aka Хам_трамвайный
// @match        https://*.gwars.io/warlog.php*
// @match        https://*.gwars.io/b0/b.php*
// @match        http://*.gwars.io/warlog.php*
// @match        http://*.gwars.io/b0/b.php*
// @grant        none
// @run-at       document-end
// @updateURL    https://tramfius.ru/scripts/CoordBattle-2.0-NextGen.user.js
// @downloadURL  https://tramfius.ru/scripts/CoordBattle-2.0-NextGen.user.js
// ==/UserScript==

(function() {
    'use strict';

    if (window.__CoordBattleLoaded) return;
    window.__CoordBattleLoaded = true;

    const st = localStorage;
    const sess = sessionStorage;

    const SPECIAL_DB = {
        granataa: ['emp_irs', 'emp_s', 'r10', 'emp', 'irs'],
        granatad: ['grenade_dg1', 'm84', 'l83a1', 'rdg2', 'smoke_g', 'dg1'],
        granatas: ['lightsm', 'lightsl', 'or3s', 'zarya', 'light_grenade', 'flashbang'],
        granatab: ['fg8bd', 'hellsbreath', 'me85', 'rgd5', 'f1', 'molotov', 'm67', 'grenade_f1', 'rg42', 'm26'],
        shahid:   ['hawk', 'eagle', 'rmb93', 'aks', 'neostead', 'gm94', 'gl06', 'mag7', 'protecta', 'spas12']
    };


    const WEAPON_COLORS = {
        auto:    '#1a73e8',
        snipe:   '#c0392b',
        drob:    '#d81b60',
        pulemet: '#e67e22',
        grenik:  '#27ae60',
        shahid:  '#8e44ad',
        pistol:  '#34495e',
        default: '#222222'
    };

    // База гранатометов с базовой дальностью и радиусом поражения (сплешем)
    const GRENADE_LAUNCHER_DB = {
        'breacher':  { name: 'Mk6 Breacher', range: 34, radius: 4 },
        'grg72':     { name: 'GRG-72',       range: 29, radius: 4 },
        'm32':       { name: 'M32 MGL',      range: 28, radius: 4 },
        'mk47':      { name: 'Mk 47 Striker',range: 27, radius: 3 },
        'mm1':       { name: 'MM-1 40mm',    range: 24, radius: 4 },
        'rg6':       { name: 'РГ-6 Гном',    range: 24, radius: 2 },
        'm202':      { name: 'M202 FLASH',   range: 20, radius: 5 },
        'balkan':    { name: 'Балкан 40мм',  range: 20, radius: 2 },
        'gmg':       { name: 'HK GMG',       range: 17, radius: 2 },
        'ags30':     { name: 'АГС-30',       range: 16, radius: 1 },
        'rpgu':      { name: 'РПГ-У',        range: 14, radius: 3 },
        'milkor':    { name: 'Milkor MGL',   range: 12, radius: 2 },
        'paw20':     { name: 'PAW-20',       range: 12, radius: 2 },
        'ptrk':      { name: 'ПТРК Корнет',  range: 12, radius: 2 },
        'grg':       { name: 'GRG-48',       range: 10, radius: 1 },
        'grom2':     { name: 'РПГ-16 Гром',  range: 10, radius: 1 },
        'gm94':      { name: 'ГМ-94',        range: 8,  radius: 2 },
        'gl06':      { name: 'GL-06',        range: 8,  radius: 2 },
        'glauncher': { name: 'Гранатомёт',   range: 8,  radius: 1 },
        'rpg':       { name: 'РПГ',          range: 5,  radius: 1 },
        'rpg7':      { name: 'РПГ-7',        range: 32, radius: 2 },
        'default':   { name: 'Mk6 Breacher (MAX)', range: 34, radius: 4 }
    };

    // Базовые дальности оружия (актуально с gwars.io/shop.php + shopc.php)
    const WEAPON_GROUPS = {
        snipe: {
            'parallax': 44, 'tessera': 42, 'arc50': 42, 'hpr': 40, 'dsr1': 38, 'talon': 38,
            'wildfire': 36, 'sv18': 36, 'msr': 35, 'bar': 34, 'm110': 34, 'awm': 34, 'sateravi': 34,
            'sr100': 33, 'thor': 32, 'gepard': 31, 'ultima': 30, 'bor762': 30, 'amr2': 30, 'mauser93': 30,
            'r11': 28, 'ksv': 28, 'ar10': 28, 'rangemaster': 28, 'steyr_ste': 28,
            'bora': 26, 'cz700': 26, 'm85': 26, 'fd308': 25, 'tikka': 24, 'barret_xm500': 24,
            'savage100fp': 22, 'cs5': 22, 'rt20': 22, 'vssk': 22,
            'ulr338': 20, 'steyr_iws': 20, 'm24': 20, 'm107': 20, 'm89sr': 20, 'tactical600': 20, 'bfg': 20,
            'savage10fp': 18, 'f2': 18, 'ssg3000': 18, 'pgm': 18, 'barret': 18,
            'falcon': 16, 'ssg2000': 16, 'om50': 16, 'svd': 16, 'm76': 16,
            'b94': 15, 'psg': 15, 'ssg': 14, 'remington700': 14, 'police': 14,
            'mauser': 12, 'm40': 12, 'cz527': 10, '149s': 8, 'l96': 8, 'svdmini': 4,
            // Арт/редкие синонимы
            'cheytac': 40, 'barrett': 38, 'trg': 36, 'blaser': 35, 'awp': 34, 'psg1': 32, 'steyr_scout': 30, 'vss': 28
        },
        grenik: {
            'breacher': 34, 'grg72': 29, 'm32': 28, 'mk47': 27, 'mm1': 24, 'rg6': 24,
            'm202': 20, 'balkan': 20, 'gmg': 17, 'ags30': 16, 'rpgu': 14,
            'milkor': 12, 'paw20': 12, 'ptrk': 12, 'grg': 10, 'grom2': 10,
            'gm94': 8, 'gl06': 8, 'glauncher': 8, 'rpg': 5
        },
        pulemet: {
            'basilisk7': 38, 'av50': 36, 'umg91': 36, 'hmg51': 34, 'hmg70': 34,
            'rmg50': 32, 'str50': 32, 'ars4': 32, 'ukm': 30, 'onyx': 30,
            'hk121': 28, 'mg5': 28, 'xk12': 28, 'lwmmg': 26, 'kord': 26,
            'sw_agc': 25, '23y_pr23': 25, 'pr23': 25, 'shrike': 24, 'xm806': 24, 'zastava': 24,
            'vektorss77': 22, 'ultimax': 22, 'ng7': 20, 'mg50': 20, 'venom': 20, 'sw_ubl37': 20,
            'minigun762': 18, 'sturm': 18, 'fort401': 16, 'pkms': 16, 'xm312': 16,
            'spitfire': 15, 'ares16': 14, 'pssg': 14, 'aat': 14, 'm61': 14, 'mg43': 13,
            'mg36': 12, 'mg4': 12, 'vz59': 12, 'aa52': 11, 'vickers': 10, 'm16lmg': 10, 'rpk74': 10,
            'pkm': 9, 'm60': 8, 'sig710': 8, 'hk21': 8, 'ameli': 8,
            'galil': 7, 'type67': 7, 'zb53': 7, 'nsv': 6, 'saw': 6, 'p41': 6, 'ar70': 6,
            'type62': 6, 'mg3': 6, 'm16a2': 6, 'bren': 6, 'pkp': 6, 'l86': 4, 'fnmag': 4,
            'type95': 2, 'lewis': 2, 'fn_min': 1
        },
        auto: {
            'outrider': 42, 'ar62': 40, 'blackarms': 38, 'bushmaster': 36, 'tailwind': 36,
            'sigmcx': 34, 'mrx81': 34, 'rec7': 32, 'sc2010': 32, 'sr7': 32,
            'thales_grl': 30, 'thales': 30, 'arx200': 30, 'm468': 29,
            'sw_m6': 28, 'ace': 28, 'cz805': 28, 'soar': 28,
            'enfield80': 26, 'sw_gl1': 26, 'sig552': 26, 'colt692': 24, 'tiger': 24, 'g41': 24, 'sw_gp34': 24,
            'vektor': 22, 'g36': 22, 'sw_xgl40': 22, 'hk762': 21,
            'sw_m203': 20, 'hk417': 20, 'ak103': 20, 'steyr_a3': 20, 'm17s': 18, 'tkb517': 18,
            'xcr': 17, 'bofors': 16, 'aps95': 16, 'sw_pubgl': 16, 'taiga': 16,
            'fnscar': 15, 'ka90': 15, 'fs2000': 14, 'groza': 14, 'hk_416': 14,
            'm82': 13, 'fnfnc': 13, 'fnfal': 12, 'sr88': 12, 'arx160': 12, 'fara83': 12, 'cz_sa': 12, 'sar': 12, 'f2000': 12,
            'g3aa': 10, 'g3': 10, 'm14': 10, 'sig': 10, 'an94': 10,
            'stg44': 8, 'trw': 8, 'steyr': 7, 'xm8': 6, 'sg541': 6, 'oicw': 6,
            'hk53': 4, 'l1a1': 4, 'g11': 4, 'ak_74': 2, 'm16': 2, 'schmeisser': 2, 'ak47': 2, 'aks': 0
        },
        drob: {
            'obsidian': 38, 'haymaker': 36, 'vortex': 35, 'r15': 34, 'caiman': 34,
            'xtr12': 32, 'mastiff': 32, 'origin12s': 30, 'ns90': 29,
            'fabarm': 28, 'sw_m6_sg': 28, 'phantom812': 28, 'srm1216': 26, 'sw_gl1_sg': 26, 'uts15': 26,
            'fnslp': 24, 'versamax': 22, 'r8': 22, 'usas15': 22, 'sw_xgl40_sg': 22, 'xm26': 20,
            'spas15': 18, 'ksg': 18, 'liberator': 16, 'sw_pubgl_sg': 16, 'usas12': 14,
            'benelli': 12, 'vepr': 12, 'mossberg': 12, 'saiga': 10, 'mag7': 7, 'toz': 7,
            'neostead': 6, 'rmb93': 4, 'm37': 4, 'sgun2': 3,
            'hawk': 2, 'striker': 2, 'remington': 2, 'jackhammer': 1, 'spas12': 0, 'hunter': 0, 'winchester1200': 0
        },
        pistol: {
            'hornet': 41, 'wildcat': 39, 'cobalt': 38, 'rattler': 36, 'riptide': 36,
            'm9': 34, 'skink': 34, 'k9': 34, 'mpx': 32, 'asmita': 32, 's9': 32,
            'apc9': 30, 'pmx': 30, 'uzipro': 28, 'gilboa': 28, 'pm06': 26, 'fmg9': 26,
            'berettamx4': 24, 'mtar21': 24, 'scorpionevo': 22, 'kriss2': 22, 'colt636': 20,
            'kedr': 16, 'mp7': 15, 'bizon': 14, '90m1': 13, 'agram': 12, 'p90': 12, 'scorpion': 12,
            'mpi81': 10, 'vihr': 10, 'fmk3': 10, 'walther': 10, 'stkinetics': 10, 'berettam12': 10,
            'colt': 8, 'ingram': 8, 'suomi': 8, 'kashtan': 8, 'saf': 7,
            'mas38': 4, 'm4': 4, 'mp5': 4, 'gg95': 3, 'lf57': 1, 'magnum': 1,
            'ump': 0, 'calico': 0, 'uzi': 0, 'eagle': 0, 'ttgun': 0, 'rbcat': 0, 'pm': 0
        }
    };

    const WEAPON_RANGES = Object.assign({}, ...Object.values(WEAPON_GROUPS));
    const WEAPON_TYPE_BY_ID = {};
    for (const [wType, map] of Object.entries(WEAPON_GROUPS)) {
        for (const id of Object.keys(map)) WEAPON_TYPE_BY_ID[id] = wType;
    }

    // Все моды оружия в игре (id из &m= / &mb= и теги [TAG], вкл. бонус к дальности)
    const WEAPON_MODS_DB = {
        '6':  { tag: 'lb',  range: 2 }, // [LB] Longbow Barrel
        '8':  { tag: 'jl',  range: 2 }, // [JL] JackLong
        '15': { tag: 'dd',  range: 1 }, // [DD] Digital Distance (auto/heavy)
        '16': { tag: 'ly',  range: 2 }, // [LY] Longshot Yellow
        '27': { tag: 'bd',  range: 1 }, // [BD] Boom Distance
        '28': { tag: 'sbd', range: 2 }, // [SBD] Super Boom Distance
        '34': { tag: 'bp',  range: 2 }, // [BP] Bullet Proof (pistol/pp)
        '43': { tag: 'dd',  range: 1 }, // [DD] Digital Distance (pistol/pp)
        '39': { tag: 'fg',  range: 2 }, // [FG] Freakin Gun
        '41': { tag: 'ho',  range: 2 }  // [HO] Heavy Optics
    };

    // Каталог АРТ-оружия: Исключительно MAX и ПРЕДМАКС уровни (включая ноябрь 2026)
    const ART_WEAPONS_CATALOG = [
        {
            category: 'Снайперки (Max 70 / Предмакс 67–68)',
            icon: '🎯',
            items: [
                { name: 'Parallax LRS [LB] (мод, MAX 70)', bu: 70, range: 46, id: 'parallax' },
                { name: 'Parallax LRS баз. (MAX 70)', bu: 70, range: 44, id: 'parallax' },
                { name: 'Tessera T4 [LB] (мод, 68)', bu: 68, range: 44, id: 'tessera' },
                { name: 'Tessera T4 баз. (68)', bu: 68, range: 42, id: 'tessera' },
                { name: 'ARC-50 [LB] (мод, 67)', bu: 67, range: 44, id: 'arc50' },
                { name: 'ARC-50 баз. (67)', bu: 67, range: 42, id: 'arc50' },
                { name: 'HPR .338 [LB] (мод, 57)', bu: 57, range: 42, id: 'hpr' }
            ]
        },
        {
            category: 'Гранатометы (Max 65 / Предмакс 48)',
            icon: '💥',
            items: [
                { name: 'Mk6 Breacher [SBD] (мод, MAX 65)', bu: 65, range: 36, radius: 4, id: 'breacher' },
                { name: 'Mk6 Breacher баз. (MAX 65)', bu: 65, range: 34, radius: 4, id: 'breacher' },
                { name: 'M32 MGL [SBD] (мод, ПРЕДМАКС 48)', bu: 48, range: 30, radius: 4, id: 'm32' },
                { name: 'M32 MGL баз. (ПРЕДМАКС 48)', bu: 48, range: 28, radius: 4, id: 'm32' }
            ]
        },
        {
            category: 'Автоматы (Max 70 / Предмакс 67)',
            icon: '🔫',
            items: [
                { name: 'Outrider SPR [LY] (мод, MAX 70)', bu: 70, range: 44, id: 'outrider' },
                { name: 'Outrider SPR баз. (MAX 70)', bu: 70, range: 42, id: 'outrider' },
                { name: 'AR-62 [LY] (мод, 67)', bu: 67, range: 42, id: 'ar62' },
                { name: 'AR-62 баз. (67)', bu: 67, range: 40, id: 'ar62' },
                { name: 'Blackarms [LY] (мод, 56)', bu: 56, range: 40, id: 'blackarms' }
            ]
        },
        {
            category: 'Пулеметы (Max 70 / Предмакс 65–68)',
            icon: '🛡️',
            items: [
                { name: 'Basilisk-7 [FG] (мод, MAX 70)', bu: 70, range: 40, id: 'basilisk7' },
                { name: 'Basilisk-7 баз. (MAX 70)', bu: 70, range: 38, id: 'basilisk7' },
                { name: 'AV-50 [FG] (мод, 68)', bu: 68, range: 38, id: 'av50' },
                { name: 'UMG-91 [FG] (мод, 65)', bu: 65, range: 38, id: 'umg91' },
                { name: 'UMG-91 баз. (65)', bu: 65, range: 36, id: 'umg91' }
            ]
        },
        {
            category: 'Дробовики (Max 70 / Предмакс 65)',
            icon: '⚡',
            items: [
                { name: 'Obsidian 10G [JL] (мод, MAX 70)', bu: 70, range: 40, id: 'obsidian' },
                { name: 'Obsidian 10G баз. (MAX 70)', bu: 70, range: 38, id: 'obsidian' },
                { name: 'Haymaker [JL] (мод, 65)', bu: 65, range: 38, id: 'haymaker' },
                { name: 'Haymaker баз. (65)', bu: 65, range: 36, id: 'haymaker' },
                { name: 'Vortex [JL] (мод, 56)', bu: 56, range: 37, id: 'vortex' }
            ]
        },
        {
            category: 'ПП (Max 71 / Предмакс 64–68)',
            icon: '🗡️',
            items: [
                { name: 'Hornet Mk II [BP] (мод, MAX 71)', bu: 71, range: 43, id: 'hornet' },
                { name: 'Hornet Mk II баз. (MAX 71)', bu: 71, range: 41, id: 'hornet' },
                { name: 'Wildcat [BP] (мод, 68)', bu: 68, range: 41, id: 'wildcat' },
                { name: 'ПП Кобальт [BP] (мод, 64)', bu: 64, range: 40, id: 'cobalt' }
            ]
        }
    ];

    const DEFAULT_COMMANDS = [
        { cls: 'cmd-tactic', cmd: 'ШАХ' },
        { cls: 'cmd-tactic', cmd: 'ФОКУС' },
        { cls: 'cmd-tactic', cmd: 'ДОБИТЬ' },
        { cls: 'cmd-tactic', cmd: 'ВХОД' },
        { cls: 'cmd-grenade', cmd: 'ДЫМ' },
        { cls: 'cmd-grenade', cmd: 'НУЖЕН ДЫМ' },
        { cls: 'cmd-grenade', cmd: 'СВЕТ' },
        { cls: 'cmd-grenade', cmd: 'НУЖЕН СВЕТ' },
        { cls: 'cmd-grenade', cmd: 'ИРИС' },
        { cls: 'cmd-grenade', cmd: 'EMP-S' },
        { cls: 'cmd-tactic', cmd: 'ХИЛ' },
        { cls: 'cmd-weapon', cmd: 'ГРЕНИК' },
        { cls: 'cmd-weapon', cmd: 'СНАЙП' },
        { cls: 'cmd-weapon', cmd: 'ПУЛЬ' },
    ];

    const getBattleId = () => {
        const params = new URLSearchParams(window.location.search);
        let bid = params.get('bid');
        if (!bid) {
            const bidInput = document.querySelector('input[name="bid"]');
            if (bidInput) bid = bidInput.value;
        }
        return bid || 'default_battle';
    };

    const getBattleKey = (key) => `${key}_${getBattleId()}`;

    let cachedGlobalMedicsRaw = null;
    let cachedGlobalMedicsSet = new Set();

    const getGlobalMedics = () => {
        try {
            const raw = st.getItem('GlobalMedicsDB');
            if (raw !== cachedGlobalMedicsRaw) {
                cachedGlobalMedicsRaw = raw;
                const arr = raw ? JSON.parse(raw) : [];
                cachedGlobalMedicsSet = new Set(arr.map(item => String(item).trim().toLowerCase()).filter(Boolean));
            }
            return cachedGlobalMedicsSet;
        } catch (e) {
            return cachedGlobalMedicsSet;
        }
    };

    const hasGlobalMedic = (nick) => {
        if (!nick || nick === 'Pokemon' || nick === 'Unknown') return false;
        return getGlobalMedics().has(nick.trim().toLowerCase());
    };

    const escapeHtml = (str) => String(str).replace(/[&<>"']/g, (ch) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));

    const parseCoordinate = (str) => {
        if (!str) return null;
        const cleaned = str.replace(/[\u2010-\u2015\u2212]/g, '-').replace(/[^\d\-]/g, '');
        const val = parseInt(cleaned, 10);
        return isNaN(val) ? null : val;
    };

    const lookupWeaponRange = (itemId, weaponName) => {
        if (itemId) {
            const cleanId = itemId.toLowerCase();
            for (const [key, range] of Object.entries(WEAPON_RANGES)) {
                if (cleanId.includes(key)) return range;
            }
        }
        if (weaponName) {
            const cleanName = weaponName.toLowerCase();
            if (cleanName.includes('parallax')) return 44;
            if (cleanName.includes('tessera')) return 42;
            if (cleanName.includes('outrider')) return 42;
            if (cleanName.includes('arc-50') || cleanName.includes('arc50')) return 42;
            if (cleanName.includes('hornet')) return 41;
            if (cleanName.includes('ar-62') || cleanName.includes('ar62')) return 40;
            if (cleanName.includes('hpr')) return 40;
            if (cleanName.includes('wildcat')) return 39;
            if (cleanName.includes('basilisk')) return 38;
            if (cleanName.includes('obsidian')) return 38;
            if (cleanName.includes('blackarms')) return 38;
            if (cleanName.includes('dsr')) return 38;
            if (cleanName.includes('кобальт') || cleanName.includes('cobalt')) return 38;
            if (cleanName.includes('av-50') || cleanName.includes('av50')) return 36;
            if (cleanName.includes('haymaker')) return 36;
            if (cleanName.includes('raptor') || cleanName.includes('umg')) return 36;
            if (cleanName.includes('hmg-51') || cleanName.includes('hmg51')) return 34;
            if (cleanName.includes('vortex')) return 35;
            if (cleanName.includes('bushrunner')) return 34;
            if (cleanName.includes('breacher')) return 34;
            if (cleanName.includes('m32')) return 28;
            // Арт-дефолты для общих названий
            if (cleanName.includes('снайп')) return 44;
            if (cleanName.includes('грен')) return 36;
            if (cleanName.includes('авто')) return 42;
            if (cleanName.includes('пуль')) return 38;
            if (cleanName.includes('дроб')) return 37;
            if (cleanName.includes('пп')) return 40;
        }
        return 36;
    };

    // Детальный парсинг модификаций оружия (+дальность, тип, радиус сплеша)
    const parseWeaponDetails = (fullHtmlCard, itemId, params, itemText, skillImgs) => {
        // 1. Прямой крафтовый/синтезный мод дальности в скобках: [С44+], [С46+], [А44+], [Г36+], [П38+], [Д34+]
        if (itemText) {
            const mDirect = /\[([САГПД])(\d+)\+?\]/i.exec(itemText);
            if (mDirect) {
                const letter = mDirect[1].toUpperCase();
                const r = parseInt(mDirect[2], 10);
                const typeMap = { 'С': 'snipe', 'А': 'auto', 'Г': 'grenik', 'П': 'pulemet', 'Д': 'drob' };
                const weaponType = typeMap[letter] || 'default';
                const isGrenadier = (weaponType === 'grenik');
                let blastRadius = isGrenadier ? 4 : 0;
                if (isGrenadier && /большой взрыв/i.test(fullHtmlCard)) {
                    blastRadius += 1;
                }
                return {
                    weaponType,
                    firingRange: r,
                    baseRange: r,
                    bonusRange: 0,
                    blastRadius,
                    isGrenadier,
                    weaponName: itemText
                };
            }
        }

        // 2. Базовая дальность и определение типа оружия
        let baseRange = 25;
        let weaponType = 'default';
        let isGrenadier = false;
        let blastRadius = 0;

        const cleanId = (itemId || '').toLowerCase();
        const cleanParams = (params || '').toLowerCase();
        const cleanText = (itemText || '').toLowerCase();

        // Проверяем, есть ли синтез оружия-донора в параметрах ?m=donor_id
        let effectiveId = cleanId;
        const mDonor = /[?&]m=([a-z0-9_\-]+)/.exec(cleanParams);
        if (mDonor && WEAPON_RANGES[mDonor[1]]) {
            effectiveId = mDonor[1];
        }

        if (GRENADE_LAUNCHER_DB[effectiveId] || GRENADE_LAUNCHER_DB[cleanId]) {
            const entry = GRENADE_LAUNCHER_DB[effectiveId] || GRENADE_LAUNCHER_DB[cleanId];
            weaponType = 'grenik';
            isGrenadier = true;
            baseRange = entry.range;
            blastRadius = entry.radius;
        } else if (WEAPON_RANGES[effectiveId]) {
            baseRange = WEAPON_RANGES[effectiveId];
            weaponType = WEAPON_TYPE_BY_ID[effectiveId] || 'default';
        } else {
            baseRange = lookupWeaponRange(effectiveId, itemText);
        }

        // 3. Анализ модификаторов и модулей (+дальность, в т.ч. двойные праздничные)
        let bonusRange = 0;

        // Моды по тегу [TAG] или параметрам &m= / &mb=
        let modBonus = 0;
        for (const [mId, mInfo] of Object.entries(WEAPON_MODS_DB)) {
            if (
                cleanText.includes(`[${mInfo.tag}]`) ||
                new RegExp(`[?&](?:m|mb)=${mId}(?:&|$)`).test(cleanParams)
            ) {
                modBonus = Math.max(modBonus, mInfo.range);
            }
        }
        bonusRange += modBonus;

        // Модули / апгрейды дальности (одиночный +1 и двойной праздничный +2)
        let moduleBonus = 0;
        if (/[?&]u=1(?:&|$)/.test(cleanParams) || /[?&]up=1(?:&|$)/.test(cleanParams)) moduleBonus += 1;
        if (/[?&](?:u2|up2)=1(?:&|$)/.test(cleanParams) || /[?&]u=1,1(?:&|$)/.test(cleanParams)) moduleBonus += 1;
        if (moduleBonus === 0) {
            const plusHits = (cleanText.match(/дальность\s*\+\s*1|\[\+1\]/gi) || []).length;
            if (plusHits >= 2 || /\[\+2\]|дальность\s*\+\s*2/i.test(cleanText)) {
                moduleBonus = 2;
            } else if (plusHits === 1) {
                moduleBonus = 1;
            }
        }
        bonusRange += Math.min(2, moduleBonus);

        // 4. Активный спецнавык «Большой взрыв» (+1 к дальности и +1 к радиусу сплеша на ход)
        if (isGrenadier && /большой взрыв/i.test(fullHtmlCard)) {
            bonusRange += 1;
            blastRadius += 1;
        }

        // Если тип еще не определен, проверяем иконки навыков
        if (weaponType === 'default' && skillImgs && skillImgs.length) {
            skillImgs.forEach(img => {
                const src = img.src || '';
                if (src.includes('skill_combat_auto')) weaponType = 'auto';
                else if (src.includes('skill_combat_snipe')) weaponType = 'snipe';
                else if (src.includes('skill_combat_shotgun') || src.includes('skill_combat_drob')) weaponType = 'drob';
                else if (src.includes('skill_combat_heavy')) weaponType = 'pulemet';
                else if (src.includes('skill_combat_explosives')) {
                    if (weaponType === 'default') {
                        weaponType = 'grenik';
                        isGrenadier = true;
                        if (!blastRadius) blastRadius = 4;
                        if (!baseRange || baseRange === 25) baseRange = 28;
                    }
                } else if (src.includes('skill_combat_pistols')) weaponType = 'pistol';
            });
        }

        if (weaponType === 'grenik') {
            isGrenadier = true;
            if (!blastRadius) blastRadius = 4;
        }

        return {
            weaponType,
            firingRange: baseRange + bonusRange,
            baseRange,
            bonusRange,
            blastRadius,
            isGrenadier,
            weaponName: itemText || effectiveId
        };
    };

    const persInfoCache = new Map();
    let pendingFetches = new Set();

    const fetchReplacementInfo = (uid, onLoaded) => {
        if (!uid) return null;
        const cacheKey = `cb_pers_${uid}`;
        if (persInfoCache.has(uid)) return persInfoCache.get(uid);

        const rawSession = sess.getItem(cacheKey);
        if (rawSession) {
            try {
                const parsed = JSON.parse(rawSession);
                persInfoCache.set(uid, parsed);
                return parsed;
            } catch (e) { }
        }

        if (pendingFetches.has(uid)) return null;
        pendingFetches.add(uid);

        fetch(`/info.php?id=${uid}`)
            .then(res => res.arrayBuffer())
            .then(buffer => {
                const decoder = new TextDecoder('windows-1251');
                const html = decoder.decode(buffer);

                let weaponId = '';
                let weaponParams = '';
                let weaponName = 'Неизвестно';
                let isMedic = /chip_medic/i.test(html) || /чип медика/i.test(html);

                const handMatch = /Правая рука:[\s\S]*?<a[^>]*href=[\"\'][^\"\']*item\.php\?item_id=([^\"\'\&]+)([^\"\'\>]*)[\"\'][^>]*>(.*?)<\/a>/i.exec(html);
                if (handMatch) {
                    weaponId = handMatch[1];
                    weaponParams = handMatch[2];
                    weaponName = handMatch[3].replace(/<[^>]+>/g, '').trim();
                } else {
                    const itemMatch = /<a[^>]*href=[\"\'][^\"\']*item\.php\?item_id=([^\"\'\&]+)([^\"\'\>]*)[\"\'][^>]*>(.*?)<\/a>/i.exec(html);
                    if (itemMatch) {
                        weaponId = itemMatch[1];
                        weaponParams = itemMatch[2];
                        weaponName = itemMatch[3].replace(/<[^>]+>/g, '').trim();
                    }
                }

                const details = parseWeaponDetails(html, weaponId, weaponParams, weaponName, []);
                const info = {
                    weaponId,
                    weaponName: details.weaponName,
                    range: details.firingRange,
                    blastRadius: details.blastRadius,
                    isGrenadier: details.isGrenadier,
                    weaponType: details.weaponType,
                    isMedic
                };

                persInfoCache.set(uid, info);
                sess.setItem(cacheKey, JSON.stringify(info));
                pendingFetches.delete(uid);

                if (typeof onLoaded === 'function') onLoaded(info);
            })
            .catch(() => {
                pendingFetches.delete(uid);
            });

        return null;
    };

    // ---- Стили Smart-интерфейса ----
    const injectStyles = () => {
        if (document.getElementById('coord-smart-styles')) return;
        const style = document.createElement('style');
        style.id = 'coord-smart-styles';
        style.innerHTML = `
            #coord-smart-root {
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Verdana, sans-serif;
                font-size: 11px;
                color: #1e293b;
                margin: 4px 0 6px 0;
                background: #ffffff;
                border: 1px solid #cbd5e1;
                border-radius: 6px;
                box-shadow: 0 2px 5px rgba(0,0,0,0.05);
                overflow: hidden;
            }

            /* Компактный Smart-HUD (34px) */
            .cb-smart-bar {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                padding: 4px 8px;
                min-height: 28px;
                background: linear-gradient(180deg, #f8fafc 0%, #edf2f7 100%);
                border-bottom: 1px solid #e2e8f0;
                gap: 6px;
            }

            .cb-hud-left, .cb-hud-right {
                display: flex;
                align-items: center;
                gap: 6px;
                flex-wrap: wrap;
            }

            .cb-pill {
                display: inline-flex;
                align-items: center;
                background: #ffffff;
                border: 1px solid #cbd5e1;
                border-radius: 4px;
                padding: 2px 6px;
                font-size: 11px;
                line-height: 14px;
                white-space: nowrap;
            }

            .cb-pill-clickable {
                cursor: pointer;
                transition: background 0.15s, border-color 0.15s;
            }
            .cb-pill-clickable:hover {
                background: #f1f5f9;
                border-color: #94a3b8;
            }

            .cb-pill-dc {
                background: #f0fdf4;
                border-color: #86efac;
                color: #166534;
                font-weight: 600;
            }

            .cb-pill-rep-green {
                background: #ecfdf5;
                border-color: #6ee7b7;
                color: #065f46;
                cursor: pointer;
            }
            .cb-pill-rep-green:hover { background: #d1fae5; }

            .cb-side-red { color: #dc2626; }
            .cb-side-blue { color: #2563eb; }

            .cb-toggle-drawer-btn {
                background: #e2e8f0;
                border: 1px solid #cbd5e1;
                border-radius: 4px;
                padding: 2px 7px;
                font-size: 11px;
                font-weight: 600;
                cursor: pointer;
                color: #334155;
            }
            .cb-toggle-drawer-btn:hover { background: #cbd5e1; }

            /* Чекбоксы чата (!* и *) */
            #cb-chat-mode-wrap {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                margin-right: 6px;
                vertical-align: middle;
            }
            .cb-chat-checkbox-label {
                display: inline-flex;
                align-items: center;
                gap: 2px;
                font-size: 11px;
                font-weight: bold;
                cursor: pointer;
                user-select: none;
                padding: 1px 4px;
                border-radius: 3px;
                border: 1px solid #cbd5e1;
                background: #f8fafc;
            }
            .cb-chat-checkbox-label:hover { background: #edf2f7; }
            .cb-chat-checkbox-label input[type="checkbox"] {
                cursor: pointer;
                margin: 0;
            }
            .cb-chk-coord-active {
                background: #fef2f2 !important;
                border-color: #f87171 !important;
                color: #b91c1c;
            }
            .cb-chk-squad-active {
                background: #eff6ff !important;
                border-color: #60a5fa !important;
                color: #1d4ed8;
            }

            /* Выдвижная шторка (Drawer) */
            .cb-drawer {
                display: none;
                background: #ffffff;
                border-top: 1px solid #e2e8f0;
            }
            .cb-drawer.open { display: block; }

            .cb-tabs {
                display: flex;
                background: #f1f5f9;
                border-bottom: 1px solid #e2e8f0;
            }
            .cb-tab {
                padding: 5px 10px;
                cursor: pointer;
                font-weight: 600;
                color: #64748b;
                border-right: 1px solid #e2e8f0;
                user-select: none;
                font-size: 11px;
            }
            .cb-tab:hover { background: #e2e8f0; color: #1e293b; }
            .cb-tab.active {
                background: #ffffff;
                color: #0f172a;
                border-bottom: 2px solid #2563eb;
                margin-bottom: -1px;
            }

            .cb-tab-content { padding: 6px 8px; display: none; }
            .cb-tab-content.active { display: block; }

            /* Таб 1: Радар */
            .cb-radar-compact {
                background: #f8fafc;
                border: 1px solid #e2e8f0;
                border-radius: 4px;
                padding: 6px 8px;
                display: flex;
                flex-direction: column;
                gap: 6px;
            }
            .cb-radar-row1 {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 4px;
            }
            .cb-radar-row2 {
                padding: 4px 6px;
                border-radius: 4px;
                font-size: 11px;
                line-height: 15px;
            }
            .cb-safe-bg { background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; }
            .cb-hit-bg  { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; }

            .cb-r-btn {
                background: #ffffff;
                border: 1px solid #cbd5e1;
                border-radius: 3px;
                padding: 2px 5px;
                font-size: 10px;
                cursor: pointer;
                font-weight: 600;
                color: #475569;
            }
            .cb-r-btn:hover { background: #f1f5f9; }
            .cb-r-btn.active-r { background: #0284c7; color: #ffffff; border-color: #0284c7; }
            .cb-r-btn.active-red { background: #dc2626; color: #ffffff; border-color: #dc2626; }
            .cb-r-btn.active-blue { background: #2563eb; color: #ffffff; border-color: #2563eb; }

            .cb-radar-input {
                width: 38px;
                padding: 1px 3px;
                border: 1px solid #cbd5e1;
                border-radius: 3px;
                font-size: 11px;
                text-align: center;
            }

            /* Каталог MAX-АРТОВ */
            .cb-art-catalog {
                margin-top: 4px;
                padding: 6px;
                background: #f1f5f9;
                border: 1px solid #e2e8f0;
                border-radius: 4px;
            }
            .cb-art-header {
                font-weight: bold;
                font-size: 10px;
                color: #334155;
                margin-bottom: 4px;
                display: flex;
                justify-content: space-between;
                cursor: pointer;
            }
            .cb-art-grid {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
                gap: 6px;
            }
            .cb-art-cat-card {
                background: #ffffff;
                border: 1px solid #cbd5e1;
                border-radius: 4px;
                padding: 4px 6px;
            }
            .cb-art-cat-title {
                font-weight: bold;
                font-size: 10px;
                color: #0f172a;
                border-bottom: 1px solid #f1f5f9;
                padding-bottom: 2px;
                margin-bottom: 4px;
            }
            .cb-art-item-btn {
                display: flex;
                justify-content: space-between;
                align-items: center;
                background: #f8fafc;
                border: 1px solid #e2e8f0;
                border-radius: 3px;
                padding: 1px 4px;
                margin-bottom: 2px;
                font-size: 10px;
                cursor: pointer;
                color: #334155;
            }
            .cb-art-item-btn:hover {
                background: #e0f2fe;
                border-color: #7dd3fc;
                color: #0369a1;
            }

            /* Таб 2: Залп гренов */
            .cb-gren-panel {
                display: flex;
                flex-direction: column;
                gap: 6px;
            }
            .cb-gren-header-bar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                background: #f0fdf4;
                border: 1px solid #bbf7d0;
                padding: 4px 8px;
                border-radius: 4px;
            }
            .cb-gren-card {
                background: #ffffff;
                border: 1px solid #cbd5e1;
                border-radius: 4px;
                padding: 6px 8px;
                display: flex;
                flex-direction: column;
                gap: 4px;
            }
            .cb-gren-card.has-target { border-left: 3px solid #22c55e; }
            .cb-gren-card.no-target { border-left: 3px solid #f59e0b; }
            .cb-gren-row1 {
                display: flex;
                justify-content: space-between;
                align-items: center;
                flex-wrap: wrap;
                gap: 4px;
            }
            .cb-gren-badge-gun {
                background: #f0fdf4;
                border: 1px solid #86efac;
                color: #166534;
                border-radius: 3px;
                padding: 1px 4px;
                font-weight: 600;
                font-size: 10px;
            }
            .cb-gren-target-box {
                background: #f8fafc;
                border: 1px solid #e2e8f0;
                border-radius: 4px;
                padding: 4px 6px;
                font-size: 11px;
            }
            .cb-gren-hit-pill {
                display: inline-block;
                background: #fee2e2;
                border: 1px solid #fca5a5;
                color: #991b1b;
                border-radius: 3px;
                padding: 0 4px;
                font-size: 10px;
                font-weight: 600;
                margin-right: 3px;
            }

            /* Таб 3: Чат и команды */
            .cb-cmd-row {
                display: flex;
                flex-wrap: wrap;
                gap: 3px;
                margin-bottom: 6px;
            }
            .cb-micro-cmd {
                border: 1px solid #cbd5e1;
                border-radius: 3px;
                padding: 2px 5px;
                font-size: 10px;
                font-weight: bold;
                background: #f8fafc;
                cursor: pointer;
                color: #334155;
            }
            .cb-micro-cmd:hover { background: #e2e8f0; }

            .cb-micro-grid { display: flex; gap: 8px; }
            .cb-micro-col { width: 50%; }
            .cb-micro-table { width: 100%; border-collapse: collapse; font-size: 10px; }
            .cb-micro-row { cursor: pointer; transition: background 0.1s; }
            .cb-micro-row:hover { background: #eff6ff; }
            .cb-micro-row td { padding: 2px 3px; border-bottom: 1px solid #f1f5f9; }
            .cb-faded { opacity: 0.35; text-decoration: line-through; }

            /* Таб 4: Разведка */
            .cb-intel-row { display: flex; gap: 6px; }
            .cb-intel-btn {
                flex: 1;
                padding: 4px 6px;
                border-radius: 4px;
                border: 1px solid #cbd5e1;
                background: #f8fafc;
                cursor: pointer;
                font-size: 11px;
                line-height: 14px;
            }
            .cb-intel-btn:hover { background: #f1f5f9; border-color: #94a3b8; }
            .cb-intel-l { border-left: 3px solid #dc2626; }
            .cb-intel-r { border-left: 3px solid #2563eb; }

            /* Инлайн-подсветка на карточках игры */
            .cb-native-hit {
                outline: 2px solid #22c55e !important;
                background-color: rgba(34, 197, 94, 0.08) !important;
            }
            .cb-inline-hit-badge {
                display: inline-block;
                background: #22c55e;
                color: #ffffff;
                font-size: 9px;
                font-weight: bold;
                padding: 0 4px;
                border-radius: 3px;
                margin-left: 4px;
                vertical-align: middle;
            }

            /* Подсветка эпицентра и сплеша залпа гренов */
            .cb-gren-epicenter {
                outline: 2px solid #eab308 !important;
                background-color: rgba(254, 240, 138, 0.35) !important;
                position: relative;
            }
            .cb-gren-splash {
                outline: 2px dashed #f97316 !important;
                background-color: rgba(254, 215, 170, 0.25) !important;
            }
        `;
        document.head.appendChild(style);
    };

    const init = () => {
        injectStyles();

        const chatLog = document.getElementById('chatlog_block0') || document.querySelector('div[id*="chatlog_block"]');
        const chatForm = document.getElementById('message_to_warlog') ? document.getElementById('message_to_warlog').form :
                         (document.querySelector('input[name="msg"]') ? document.querySelector('input[name="msg"]').form : null);

        let root = document.getElementById('coord-smart-root');
        if (!root) {
            root = document.createElement('div');
            root.id = 'coord-smart-root';
            if (chatForm) {
                chatForm.parentNode.insertBefore(root, chatForm);
            } else if (chatLog) {
                chatLog.parentNode.insertBefore(root, chatLog);
            } else {
                const mainTable = document.querySelector('table.wbmap') || document.querySelector('table');
                if (mainTable) mainTable.parentNode.insertBefore(root, mainTable);
                else document.body.insertBefore(root, document.body.firstChild);
            }
        }

        const getChatInput = () => document.querySelector('input[name="msg"]') ||
                                   document.querySelector('input[name="newmessage"]');

        const insertChatPrefix = (input) => {
            if (!input) return;
            const chCoord = st.getItem('ChCoord') === '1';
            const chSquad = st.getItem('ChSquad') === '1';
            if (chCoord && !/^!\*/.test(input.value)) {
                input.value = '!*' + input.value;
            } else if (chSquad && !/^\*/.test(input.value)) {
                input.value = '*' + input.value;
            }
        };

        const setupChatCheckboxes = () => {
            const inpTextChat = getChatInput();
            if (!inpTextChat) return;

            let wrap = document.getElementById('cb-chat-mode-wrap');
            if (!wrap) {
                wrap = document.createElement('span');
                wrap.id = 'cb-chat-mode-wrap';
                wrap.innerHTML = `
                    <label class="cb-chat-checkbox-label ${st.getItem('ChCoord') === '1' ? 'cb-chk-coord-active' : ''}" id="cb-lbl-coord" title="Сказать как координатор (!*)">
                        <input type="checkbox" id="cb-say-coord" ${st.getItem('ChCoord') === '1' ? 'checked' : ''}>
                        <b>!*</b>
                    </label>
                    <label class="cb-chat-checkbox-label ${st.getItem('ChSquad') === '1' ? 'cb-chk-squad-active' : ''}" id="cb-lbl-squad" title="Сказать синдикату / скваду (*)">
                        <input type="checkbox" id="cb-say-squad" ${st.getItem('ChSquad') === '1' ? 'checked' : ''}>
                        <b>*</b>
                    </label>
                `;
                inpTextChat.parentNode.insertBefore(wrap, inpTextChat);

                const chkCoord = wrap.querySelector('#cb-say-coord');
                const chkSquad = wrap.querySelector('#cb-say-squad');
                const lblCoord = wrap.querySelector('#cb-lbl-coord');
                const lblSquad = wrap.querySelector('#cb-lbl-squad');

                chkCoord.addEventListener('change', () => {
                    if (chkCoord.checked) {
                        if (chkSquad) chkSquad.checked = false;
                        st.setItem('ChSquad', '0');
                        st.setItem('ChCoord', '1');
                        if (lblSquad) lblSquad.classList.remove('cb-chk-squad-active');
                        lblCoord.classList.add('cb-chk-coord-active');
                        inpTextChat.value = inpTextChat.value.replace(/^\s*\*\s*/, '');
                        if (!/^!\*/.test(inpTextChat.value)) {
                            inpTextChat.value = '!*' + inpTextChat.value;
                        }
                    } else {
                        lblCoord.classList.remove('cb-chk-coord-active');
                        inpTextChat.value = inpTextChat.value.replace(/^\s*!\*\s*/, '');
                        st.setItem('ChCoord', '0');
                    }
                    inpTextChat.focus();
                });

                chkSquad.addEventListener('change', () => {
                    if (chkSquad.checked) {
                        if (chkCoord) chkCoord.checked = false;
                        st.setItem('ChCoord', '0');
                        st.setItem('ChSquad', '1');
                        if (lblCoord) lblCoord.classList.remove('cb-chk-coord-active');
                        lblSquad.classList.add('cb-chk-squad-active');
                        inpTextChat.value = inpTextChat.value.replace(/^\s*!\*\s*/, '');
                        if (!/^\*/.test(inpTextChat.value)) {
                            inpTextChat.value = '*' + inpTextChat.value;
                        }
                    } else {
                        lblSquad.classList.remove('cb-chk-squad-active');
                        inpTextChat.value = inpTextChat.value.replace(/^\s*\*\s*/, '');
                        st.setItem('ChSquad', '0');
                    }
                    inpTextChat.focus();
                });

                inpTextChat.addEventListener('click', () => {
                    if (st.getItem('ChCoord') === '1' && !/^!\*/.test(inpTextChat.value)) {
                        inpTextChat.value = '!*' + inpTextChat.value;
                    } else if (st.getItem('ChSquad') === '1' && !/^\*/.test(inpTextChat.value)) {
                        inpTextChat.value = '*' + inpTextChat.value;
                    }
                });
            }
        };

        const appendToChat = (text, isNick = false, nickName = '') => {
            const input = getChatInput();
            if (!input) return;
            insertChatPrefix(input);
            input.value += text;
            input.focus();

            if (isNick && nickName) {
                const el = document.getElementById(`cb-row-${nickName}`);
                if (el) el.classList.add('cb-faded');
                const saved = sess.getItem(getBattleKey('FadedNicks')) || '';
                sess.setItem(getBattleKey('FadedNicks'), `${saved}${nickName}|`);
            }
        };

        // Состояние интерфейса
        let isDrawerOpen = st.getItem('CB_DrawerOpen') === '1';
        let activeTab = st.getItem('CB_ActiveTab') || 'radar';
        if (activeTab === 'belt_grenade' || activeTab === 'grenadiers') activeTab = 'radar';
        let mySide = st.getItem('CB_MySide') || 'left';
        let radarRange = parseInt(st.getItem('RadarRange') || '36', 10);
        let radarTeam = st.getItem('RadarTeam') || 'auto';
        let isArtCatalogOpen = st.getItem('CB_ArtCatalogOpen') === '1';

        let spentState = {
            usedGrenades: new Set(),
            usedMedics: new Set(),
            logMedics: new Set(),
            parsedLineCount: 0,
            lastChatLen: -1
        };

        const SPENT_PRE_RE = /бросил|метнул|кинул|лечит|подлечивает|вылечил|перевязал|аптечк|чип медика|медик/i;
        const GRENADE_RE = /^([^\s:,[\]]+)(?:\s*\[\d+\])?.*?(бросил|метнул|кинул).*?(гранату|свет|дым|ирис|грен|emp)/i;
        const MEDIC_USED_RE = /^([^\s:,[\]]+)(?:\s*\[\d+\])?.*?(?:лечит|подлечивает|вылечил|перевязал|использовал аптечку|чип медика)/i;
        const MEDIC_TAG_RE = /^([^\s:,[\]]+)(?:\s*\[\d+\])?.*?(медик)/i;

        const parseSpentLog = () => {
            const chatText = chatLog ? chatLog.textContent : (document.body ? document.body.textContent : '');
            if (!chatText) return spentState;
            if (chatText.length === spentState.lastChatLen) return spentState;

            const lines = chatText.split('\n');
            if (lines.length < spentState.parsedLineCount) {
                spentState.usedGrenades.clear();
                spentState.usedMedics.clear();
                spentState.logMedics.clear();
                spentState.parsedLineCount = 0;
            }

            for (let i = spentState.parsedLineCount; i < lines.length; i++) {
                const line = lines[i].trim();
                if (!line || !SPENT_PRE_RE.test(line)) continue;

                const gMatch = GRENADE_RE.exec(line);
                if (gMatch) spentState.usedGrenades.add(gMatch[1].trim().toLowerCase());

                const mMatch = MEDIC_USED_RE.exec(line);
                if (mMatch) {
                    const mNick = mMatch[1].trim().toLowerCase();
                    spentState.usedMedics.add(mNick);
                    spentState.logMedics.add(mNick);
                }

                const medMatch = MEDIC_TAG_RE.exec(line);
                if (medMatch) spentState.logMedics.add(medMatch[1].trim().toLowerCase());
            }

            spentState.parsedLineCount = lines.length;
            spentState.lastChatLen = chatText.length;
            return spentState;
        };

        const parsePlayerCard = (card, spentActions) => {
            const nickEl = card.querySelector('a[href*="/info.php?id="] b') ||
                           card.querySelector('a[href*="/info.php?id="]') ||
                           card.querySelector('a[href*="npc"] b') ||
                           card.querySelector('b');
            let nick = nickEl ? nickEl.textContent.trim().replace(/\s*\[NPC\]/i, '') : 'Unknown';

            const tagEl = card.querySelector('span.battletags');
            const pos = tagEl ? tagEl.textContent.trim() : '';

            const hpMatch = /HP:\s*(\d+)\/(\d+)/.exec(card.textContent);
            const curHp = hpMatch ? parseInt(hpMatch[1], 10) : 0;
            const maxHp = hpMatch ? parseInt(hpMatch[2], 10) : 1;
            const isAlive = curHp > 0;

            const distMatch = /Расстояние:\s*([^\s<]+)/.exec(card.textContent);
            const coord = distMatch ? parseCoordinate(distMatch[1]) : null;

            const visMatch = /Видимость:\s*(\d+)%/.exec(card.textContent);
            const vis = visMatch ? parseInt(visMatch[1], 10) : null;

            const nickLower = nick.toLowerCase();
            const isMedicSpent = spentActions.usedMedics.has(nickLower);
            const isMedicKnown = spentActions.logMedics.has(nickLower) || hasGlobalMedic(nick) ||
                                 Boolean(card.querySelector('[title*="Медик" i], [alt*="Медик" i], img[src*="medic" i]'));

            let weaponId = '';
            let weaponParams = '';
            let weaponText = '';
            let grenadeType = null;
            const isGrenadeSpent = spentActions.usedGrenades.has(nickLower);

            const itemLinks = card.querySelectorAll('a[href*="item.php?item_id="]');
            itemLinks.forEach(link => {
                const match = link.href.match(/\?item_id=([^&$]+)(.*)/);
                if (!match) return;
                const itemId = match[1].toLowerCase();
                const params = match[2] || '';

                if (!grenadeType) {
                    if (SPECIAL_DB.granataa.includes(itemId)) grenadeType = 'emp';
                    else if (SPECIAL_DB.granatad.includes(itemId)) grenadeType = 'smoke';
                    else if (SPECIAL_DB.granatas.includes(itemId)) grenadeType = 'flash';
                    else if (SPECIAL_DB.granatab.includes(itemId)) grenadeType = 'bomb';

                }

                // Игнорируем броню/чипы при поиске основного ствола
                if (itemId.includes('helmet') || itemId.includes('vest') || itemId.includes('camo') ||
                    itemId.includes('boots') || itemId.includes('cloak') || itemId.includes('shield') ||
                    itemId.includes('chip') || itemId.includes('medic') || itemId.includes('tundra') ||
                    itemId.includes('barhan') || itemId.includes('coyote') || itemId.includes('armour')) {
                    return;
                }

                if (Object.values(SPECIAL_DB).some(arr => arr.includes(itemId))) {
                    return;
                }

                if (!weaponId) {
                    weaponId = itemId;
                    weaponParams = params;
                    weaponText = link.textContent.trim() || link.getAttribute('title') || itemId;
                }
            });

            const skillImgs = card.querySelectorAll('img[src*="/skill_combat_"]');
            const details = parseWeaponDetails(card.innerHTML, weaponId, weaponParams, weaponText, skillImgs);

            return {
                cardEl: card,
                nick, pos, curHp, maxHp, isAlive, coord, vis,
                weaponId,
                weaponName: details.weaponName,
                weaponType: details.weaponType,
                weaponColor: WEAPON_COLORS[details.weaponType] || WEAPON_COLORS.default,
                firingRange: details.firingRange,
                baseRange: details.baseRange,
                bonusRange: details.bonusRange,
                blastRadius: details.blastRadius,
                isGrenadier: details.isGrenadier,
                isMedic: isMedicKnown,
                isMedicAvailable: isMedicKnown && !isMedicSpent,
                isMedicSpent,
                grenadeType,
                isGrenadeSpent
            };
        };

        const collectBattleData = (spentActions) => {
            let leftContainer = document.getElementById('left_users_block0');
            let rightContainer = document.getElementById('right_users_block0');

            if (!leftContainer || !rightContainer) {
                const tds = Array.from(document.querySelectorAll('td.greenlightbg[valign="top"]'))
                    .filter(td => td.querySelector('.customscroll'));
                if (tds.length >= 2) {
                    leftContainer = leftContainer || tds[0];
                    rightContainer = rightContainer || tds[tds.length - 1];
                } else {
                    const fallbackTds = Array.from(document.querySelectorAll('td'))
                        .filter(td => td.querySelector('.customscroll') && !td.querySelector('table .customscroll'));
                    if (fallbackTds.length >= 2) {
                        leftContainer = leftContainer || fallbackTds[0];
                        rightContainer = rightContainer || fallbackTds[fallbackTds.length - 1];
                    }
                }
            }

            const parseContainer = (cont) => {
                if (!cont) return [];
                const cards = cont.querySelectorAll('.customscroll');
                const list = [];
                cards.forEach(c => list.push(parsePlayerCard(c, spentActions)));
                return list;
            };

            const leftPlayers = parseContainer(leftContainer);
            const rightPlayers = parseContainer(rightContainer);

            let isUserInBattle = false;
            let activeSide = mySide;

            const myNickEl = document.querySelector('.gw-header-col2 a[href*="/info.php?id="] b') ||
                             document.querySelector('a[href*="/info.php?id="][style*="font-weight:bold"]') ||
                             document.querySelector('nobr a[href*="/info.php?id="] b');
            const myNick = myNickEl ? myNickEl.textContent.trim().toLowerCase() : '';

            if (myNick) {
                if (leftPlayers.some(p => p.nick.toLowerCase() === myNick)) {
                    isUserInBattle = true;
                    activeSide = 'left';
                } else if (rightPlayers.some(p => p.nick.toLowerCase() === myNick)) {
                    isUserInBattle = true;
                    activeSide = 'right';
                }
            }

            let zamCountL = 0;
            let zamCountR = 0;
            const redheads = document.querySelectorAll('td.redhead');
            if (redheads.length >= 2) {
                const matchL = /(\d+)\s*замен/i.exec(redheads[0].textContent);
                if (matchL) zamCountL = parseInt(matchL[1], 10);
                const matchR = /(\d+)\s*замен/i.exec(redheads[1].textContent);
                if (matchR) zamCountR = parseInt(matchR[1], 10);
            }

            const activeReplacements = [];
            const obsContainer = document.getElementById('observers_block0') || document.querySelector('div[id*="observers_block"]');
            if (obsContainer) {
                const nobrs = obsContainer.querySelectorAll('nobr');
                nobrs.forEach(nb => {
                    const infoA = nb.querySelector('a[href*="/info.php?id="]');
                    if (!infoA) return;

                    const matchId = infoA.href.match(/id=(\d+)/);
                    const uid = matchId ? matchId[1] : '';
                    const nick = infoA.textContent.trim();

                    const isGreen = Boolean(nb.querySelector('span[style*="#33AA33" i], font[color="#33AA33" i], font[color="green" i]'));

                    let targetTeam = 'unknown';
                    if (nb.textContent.includes('влево') || nb.textContent.includes('←')) targetTeam = 'left';
                    else if (nb.textContent.includes('вправо') || nb.textContent.includes('→')) targetTeam = 'right';
                    else {
                        targetTeam = (activeSide === 'left') ? 'left' : 'right';
                    }

                    if (isGreen) {
                        const cachedEq = fetchReplacementInfo(uid, () => {
                            scheduleRender();
                        });

                        const range = cachedEq ? cachedEq.range : lookupWeaponRange('', nick);
                        const weaponName = cachedEq ? cachedEq.weaponName : 'Оружие...';

                        activeReplacements.push({
                            uid, nick, isGreen, targetTeam, range, weaponName,
                            blastRadius: cachedEq ? cachedEq.blastRadius : 4,
                            isGrenadier: cachedEq ? cachedEq.isGrenadier : false,
                            isMedic: cachedEq ? cachedEq.isMedic : false
                        });
                    }
                });
            }

            return {
                leftPlayers, rightPlayers, isUserInBattle, activeSide, myNick,
                zamCountL, zamCountR, activeReplacements
            };
        };

        const computeTactics = (leftPlayers, rightPlayers, entrantSide, R) => {
            const leftAlive = leftPlayers.filter(p => p.isAlive && p.coord !== null);
            const rightAlive = rightPlayers.filter(p => p.isAlive && p.coord !== null);

            if (!leftAlive.length || !rightAlive.length) return null;

            const FL_player = leftAlive.reduce((max, p) => p.coord > max.coord ? p : max, leftAlive[0]);
            const FR_player = rightAlive.reduce((min, p) => p.coord < min.coord ? p : min, rightAlive[0]);

            const FL = FL_player.coord;
            const FR = FR_player.coord;
            const dist = FR - FL;
            const DC = Number(((FL + FR) / 2.0).toFixed(1));

            const halfR = Number((R / 2.0).toFixed(1));
            let spawnPos = 0;
            let reachBoundary = 0;
            let targetTeam = 'red';
            let targetDefenders = [];

            if (entrantSide === 'right' || entrantSide === 'blue') {
                targetTeam = 'blue';
                spawnPos = Number((DC + halfR).toFixed(1));
                reachBoundary = Number((DC - halfR).toFixed(1));
                targetDefenders = leftAlive;
            } else {
                targetTeam = 'red';
                spawnPos = Number((DC - halfR).toFixed(1));
                reachBoundary = Number((DC + halfR).toFixed(1));
                targetDefenders = rightAlive;
            }

            const targetDetails = targetDefenders.map(p => {
                const distToEntrant = Math.abs(p.coord - spawnPos);
                const inReach = distToEntrant <= R;
                const stepsDiff = Number((distToEntrant - R).toFixed(1));
                return {
                    nick: p.nick,
                    pos: p.pos,
                    coord: p.coord,
                    curHp: p.curHp,
                    maxHp: p.maxHp,
                    distToEntrant,
                    inReach,
                    stepsDiff,
                    cardEl: p.cardEl
                };
            });

            targetDetails.sort((a, b) => a.distToEntrant - b.distToEntrant);

            const targetsInReach = targetDetails.filter(t => t.inReach);

            return {
                FL, FR, dist, DC,
                frontlineLeftNick: FL_player.nick,
                frontlineRightNick: FR_player.nick,
                spawnPos, reachBoundary, halfR, R,
                targetTeam,
                totalDefendersCount: targetDefenders.length,
                targetsInReachCount: targetsInReach.length,
                targetDetails
            };
        };



        const highlightTargetsOnField = (tactics) => {
            document.querySelectorAll('.cb-native-hit').forEach(el => el.classList.remove('cb-native-hit'));
            document.querySelectorAll('.cb-inline-hit-badge').forEach(el => el.remove());

            if (!tactics || !tactics.targetDetails) return;

            tactics.targetDetails.forEach(t => {
                if (t.inReach && t.cardEl) {
                    t.cardEl.classList.add('cb-native-hit');
                    const headerLink = t.cardEl.querySelector('a[href*="/info.php?id="]');
                    if (headerLink && !headerLink.querySelector('.cb-inline-hit-badge')) {
                        const badge = document.createElement('span');
                        badge.className = 'cb-inline-hit-badge';
                        badge.textContent = `🎯 дист ${t.distToEntrant}`;
                        badge.title = `В зоне поражения вошедшего (дальность ${tactics.R}, запас ${Math.abs(t.stepsDiff)} шагов)`;
                        headerLink.appendChild(badge);
                    }
                }
            });
        };


        const render = () => {
            setupChatCheckboxes();

            const spentActions = parseSpentLog();
            const battleData = collectBattleData(spentActions);
            const {
                leftPlayers, rightPlayers, isUserInBattle, activeSide, myNick,
                zamCountL, zamCountR, activeReplacements
            } = battleData;

            const myTeam = activeSide === 'left' ? leftPlayers : rightPlayers;
            const oppTeam = activeSide === 'left' ? rightPlayers : leftPlayers;

            let entrantSide = radarTeam;
            if (entrantSide === 'auto') {
                entrantSide = (activeSide === 'left') ? 'right' : 'left';
            }

            const tactics = computeTactics(leftPlayers, rightPlayers, entrantSide, radarRange);
            highlightTargetsOnField(tactics);


            const fadedRaw = sess.getItem(getBattleKey('FadedNicks')) || '';
            const fadedSet = new Set(fadedRaw.split('|').filter(Boolean));

            // ---- 1. Компактный Smart-HUD (34px) ----
            let dcText = '🎯 ДЦ: расчет...';
            let distText = '';
            if (tactics) {
                const dcSign = tactics.DC > 0 ? '+' + tactics.DC : tactics.DC;
                dcText = `🎯 ДЦ: <b>${dcSign}</b> (дист ${tactics.dist})`;
                distText = `L: ${tactics.FL} (${escapeHtml(tactics.frontlineLeftNick)}) vs R: ${tactics.FR} (${escapeHtml(tactics.frontlineRightNick)})`;
            }

            let firstRepPill = '';
            if (activeReplacements.length) {
                const rep0 = activeReplacements[0];
                const isBlue = (rep0.targetTeam === 'right');
                let hitsCount = 0;
                if (tactics) {
                    const reachB = isBlue ? Number((tactics.DC - rep0.range / 2.0).toFixed(1)) : Number((tactics.DC + rep0.range / 2.0).toFixed(1));
                    const opp = isBlue ? leftPlayers.filter(p => p.isAlive && p.coord !== null) : rightPlayers.filter(p => p.isAlive && p.coord !== null);
                    hitsCount = opp.filter(p => isBlue ? p.coord >= reachB : p.coord <= reachB).length;
                }
                const hitBadge = hitsCount > 0 ? `🎯 <b>${hitsCount}</b>` : `🛡️ 0`;
                firstRepPill = `
                    <span class="cb-pill cb-pill-rep-green cb-apply-rep-btn" data-r="${rep0.range}" data-team="${isBlue ? 'blue' : 'red'}" title="Зеленая замена: нажмите, чтобы применить в Радаре">
                        🟢 <b>${escapeHtml(rep0.nick)}</b>: ${escapeHtml(rep0.weaponName)} (R=${rep0.range}) ➔ ${hitBadge}
                    </span>
                `;
            }

            const sideStatusText = isUserInBattle ?
                `<b class="${activeSide === 'right' ? 'cb-side-blue' : 'cb-side-red'}">${activeSide === 'right' ? '🔵 СИНИЕ' : '🔴 КРАСНЫЕ'}</b>` :
                `<b class="${activeSide === 'right' ? 'cb-side-blue' : 'cb-side-red'}">${activeSide === 'right' ? '🔵 СИНИЕ' : '🔴 КРАСНЫЕ'}</b> (Штаб)`;

            const myTeamPlayers = activeSide === 'right' ? rightPlayers : leftPlayers;
            const myMedicsReady = myTeamPlayers.filter(p => p.isAlive && p.isMedicAvailable).length;
            const mySmokesReady = myTeamPlayers.filter(p => p.isAlive && p.grenadeType === 'smoke' && !p.isGrenadeSpent).length;
            const myEmpReady = myTeamPlayers.filter(p => p.isAlive && p.grenadeType === 'emp' && !p.isGrenadeSpent).length;
            const blindedCount = myTeamPlayers.filter(p => p.isAlive && p.vis !== null && p.vis < 100).length;

            const smartBarHtml = `
                <div class="cb-smart-bar">
                    <div class="cb-hud-left">
                        <span class="cb-pill cb-pill-dc" title="${escapeHtml(distText)}">${dcText}</span>
                        <span class="cb-pill" title="Живые бойцы">🔴 <b>${leftPlayers.filter(p => p.isAlive).length}</b> : <b>${rightPlayers.filter(p => p.isAlive).length}</b> 🔵</span>
                        <span class="cb-pill" title="Доступные замены команд">🔄 🔴 <b>${zamCountL}</b> | 🔵 <b>${zamCountR}</b></span>
                        <span class="cb-pill" title="Ресурсы вашей команды: доступные медики / дымы / EMP / в дыму">💊<b>${myMedicsReady}</b> 💨<b>${mySmokesReady}</b> ⚡<b>${myEmpReady}</b>${blindedCount ? ` 🌫️<b>${blindedCount}</b>` : ''}</span>
                        ${firstRepPill}
                    </div>
                    <div class="cb-hud-right">
                        <span class="cb-pill cb-pill-clickable" id="cb-toggle-side" title="Нажмите для переключения команды">
                            🛡️ ${sideStatusText} ⇄
                        </span>
                        <button class="cb-toggle-drawer-btn" id="cb-toggle-drawer" title="Свернуть / Развернуть (Alt+Z)">
                            ${isDrawerOpen ? '▲ Свернуть' : '▼ Панель'}
                        </button>
                    </div>
                </div>
            `;

            // ---- 2. Выдвижная шторка (Drawer) с вкладками ----
            // Вкладка 1: Радар замен
            let radarContentHtml = '';
            if (tactics) {
                const isDanger = tactics.targetsInReachCount > 0;
                const oppName = tactics.targetTeam === 'blue' ? 'Красным' : 'Синим';

                const targetListText = tactics.targetDetails.map(t => {
                    if (t.inReach) {
                        return `<span style="color:#b91c1c;font-weight:bold;">[${t.pos}] ${escapeHtml(t.nick)} (${t.distToEntrant}ш) 🎯</span>`;
                    } else {
                        return `<span style="color:#64748b;">[${t.pos}] ${escapeHtml(t.nick)} (${t.distToEntrant}ш, +${t.stepsDiff})</span>`;
                    }
                }).join(' · ');

                // Генерация каталога арт-оружия MAX
                const artCatalogHtml = ART_WEAPONS_CATALOG.map(cat => `
                    <div class="cb-art-cat-card">
                        <div class="cb-art-cat-title">${cat.icon} ${cat.category}</div>
                        ${cat.items.map(it => `
                            <div class="cb-art-item-btn cb-r-btn" data-r="${it.range}" title="${escapeHtml(it.name)} (БУ ${it.bu}, Дальность ${it.range}${it.radius ? ', Радиус ' + it.radius : ''})">
                                <span><b>R=${it.range}</b> ${escapeHtml(it.name)}</span>
                                <span style="color:#64748b;font-size:9px;">БУ ${it.bu}</span>
                            </div>
                        `).join('')}
                    </div>
                `).join('');

                radarContentHtml = `
                    <div class="cb-radar-compact">
                        <div class="cb-radar-row1">
                            <span>Вход:</span>
                            <button class="cb-r-btn ${tactics.targetTeam === 'red' ? 'active-red' : ''}" data-team="red">🔴 Красные (слева)</button>
                            <button class="cb-r-btn ${tactics.targetTeam === 'blue' ? 'active-blue' : ''}" data-team="blue">🔵 Синие (справа)</button>
                            <span style="margin-left:4px;">R:</span>
                            <button class="cb-r-btn ${tactics.R === 46 ? 'active-r' : ''}" data-r="46">46 Снайп [С46+]</button>
                            <button class="cb-r-btn ${tactics.R === 44 ? 'active-r' : ''}" data-r="44">44 ARC [LB]</button>
                            <button class="cb-r-btn ${tactics.R === 42 ? 'active-r' : ''}" data-r="42">42 AR-62 [LY] / ARC</button>
                            <button class="cb-r-btn ${tactics.R === 41 ? 'active-r' : ''}" data-r="41">41 AR-62 [DD]</button>
                            <button class="cb-r-btn ${tactics.R === 40 ? 'active-r' : ''}" data-r="40">40 HPR / AR-62</button>
                            <button class="cb-r-btn ${tactics.R === 38 ? 'active-r' : ''}" data-r="38">38 Raptor [FG] / Blackarms</button>
                            <button class="cb-r-btn ${tactics.R === 37 ? 'active-r' : ''}" data-r="37">37 Vortex [JL]</button>
                            <button class="cb-r-btn ${tactics.R === 36 ? 'active-r' : ''}" data-r="36">36 Breacher [SBD] (Max)</button>
                            <button class="cb-r-btn ${tactics.R === 35 ? 'active-r' : ''}" data-r="35">35 Vortex баз.</button>
                            <button class="cb-r-btn ${tactics.R === 34 ? 'active-r' : ''}" data-r="34">34 Breacher баз. (Max)</button>
                            <button class="cb-r-btn ${tactics.R === 30 ? 'active-r' : ''}" data-r="30">30 M32 [SBD] (Предмакс)</button>
                            <button class="cb-r-btn ${tactics.R === 28 ? 'active-r' : ''}" data-r="28">28 M32 баз. (Предмакс)</button>
                            <input type="number" class="cb-radar-input" id="cb-radar-custom-r" value="${tactics.R}" title="Своя дальность">
                            <button class="cb-r-btn" id="cb-toggle-art-catalog" style="margin-left:auto;">💎 ${isArtCatalogOpen ? 'Скрыть арты' : 'Каталог MAX / ПРЕДМАКС АРТ'}</button>
                        </div>
                        <div class="cb-radar-row2 ${isDanger ? 'cb-hit-bg' : 'cb-safe-bg'}">
                            <b>Спавн: ${tactics.spawnPos > 0 ? '+' + tactics.spawnPos : tactics.spawnPos}</b>, прострел за ДЦ на <b>${tactics.halfR}</b> шагов (граница ${tactics.reachBoundary}).<br>
                            ${isDanger ? `⚠️ <b>ДОСТАЕТ ${tactics.targetsInReachCount} из ${tactics.totalDefendersCount} по ${oppName}:</b>` : `🛡️ <b>БЕЗОПАСНО по ${oppName} (0 попаданий):</b>`} ${targetListText}
                        </div>
                        <div class="cb-art-catalog" id="cb-art-catalog-block" style="display:${isArtCatalogOpen ? 'block' : 'none'};">
                            <div class="cb-art-header">
                                <span>💎 АРТ-ОРУЖИЕ: МАКСИМАЛЬНОЕ И ПРЕДМАКСИМАЛЬНОЕ (Клик — применить дальность):</span>
                            </div>
                            <div class="cb-art-grid">
                                ${artCatalogHtml}
                            </div>
                        </div>
                    </div>
                `;
            }


            // Вкладка 3: Команды и чат
            const cmdButtonsHtml = DEFAULT_COMMANDS.map(c =>
                `<div class="cb-micro-cmd" data-cmd="${escapeHtml(c.cmd)}">${escapeHtml(c.cmd)}</div>`
            ).join('');

            const renderMicroTable = (players) => {
                const rows = players.map(p => {
                    const isFaded = fadedSet.has(p.nick);
                    const rangeHtml = p.coord !== null ? `<b>${p.coord > 0 ? '+' + p.coord : p.coord}</b>` : '';
                    const visHtml = (p.vis !== null && p.vis < 100) ? ` <span title="Видимость ${p.vis}%" style="color:#64748b;font-size:10px;">🌫️${p.vis}%</span>` : '';
                    return `
                        <tr class="cb-micro-row ${isFaded ? 'cb-faded' : ''}" data-nick="${escapeHtml(p.nick)}" title="Клик — ник в чат">
                            <td style="color:#0284c7;font-weight:bold;width:20px;">[${escapeHtml(p.pos)}]</td>
                            <td style="color:${p.weaponColor};font-weight:bold;">${escapeHtml(p.nick)}${visHtml}</td>
                            <td style="color:#64748b;text-align:right;">${p.curHp} HP</td>
                            <td style="color:#334155;text-align:right;width:30px;">${rangeHtml}</td>
                        </tr>
                    `;
                }).join('');
                return `<table class="cb-micro-table">${rows}</table>`;
            };

            // Вкладка 4: Разведка
            const buildIntelText = (players, label) => {
                let smokes = 0, flash = 0, emp = 0;
                const readyM = [], spentM = [];
                players.forEach(p => {
                    if (p.grenadeType === 'smoke' && !p.isGrenadeSpent) smokes++;
                    if (p.grenadeType === 'flash' && !p.isGrenadeSpent) flash++;
                    if (p.grenadeType === 'emp' && !p.isGrenadeSpent) emp++;
                    if (p.isMedic) {
                        const str = `${p.nick}[${p.pos}]`;
                        if (p.isMedicAvailable) readyM.push(str);
                        else spentM.push(str);
                    }
                });
                const medStr = readyM.length ? readyM.join(', ') : 'нет';
                const spentStr = spentM.length ? ` (исп: ${spentM.join(', ')})` : '';
                return `${label}: Дым: ${smokes}, Свет: ${flash}, Актив: ${emp}, Медики: ${medStr}${spentStr}`;
            };

            const leftIntelText = buildIntelText(leftPlayers, '🔴 Красные');
            const rightIntelText = buildIntelText(rightPlayers, '🔵 Синие');

            const drawerHtml = `
                <div class="cb-drawer ${isDrawerOpen ? 'open' : ''}">
                    <div class="cb-tabs">
                        <div class="cb-tab ${activeTab === 'radar' ? 'active' : ''}" data-tab="radar">🎯 Радар замен</div>
                        <div class="cb-tab ${activeTab === 'chat' ? 'active' : ''}" data-tab="chat">⚡ Команды и Чат</div>
                        <div class="cb-tab ${activeTab === 'intel' ? 'active' : ''}" data-tab="intel">💊 Разведка</div>
                    </div>
                    <div class="cb-tab-content ${activeTab === 'radar' ? 'active' : ''}" id="cb-tab-radar">
                        ${radarContentHtml}
                    </div>
                    <div class="cb-tab-content ${activeTab === 'chat' ? 'active' : ''}" id="cb-tab-chat">
                        <div class="cb-cmd-row">
                            ${cmdButtonsHtml}
                            <div class="cb-micro-cmd" data-action="reset">✕ Сброс</div>
                        </div>
                        <div class="cb-micro-grid">
                            <div class="cb-micro-col">${renderMicroTable(leftPlayers)}</div>
                            <div class="cb-micro-col">${renderMicroTable(rightPlayers)}</div>
                        </div>
                    </div>
                    <div class="cb-tab-content ${activeTab === 'intel' ? 'active' : ''}" id="cb-tab-intel">
                        <div class="cb-intel-row">
                            <div class="cb-intel-btn cb-intel-l" data-chat-text="${escapeHtml(leftIntelText)}" title="Клик — отправить в чат">
                                <b>🔴 Разведка L:</b> ${escapeHtml(leftIntelText.split(': ')[1] || '')}
                            </div>
                            <div class="cb-intel-btn cb-intel-r" data-chat-text="${escapeHtml(rightIntelText)}" title="Клик — отправить в чат">
                                <b>🔵 Разведка R:</b> ${escapeHtml(rightIntelText.split(': ')[1] || '')}
                            </div>
                        </div>
                    </div>
                </div>
            `;

            root.innerHTML = smartBarHtml + drawerHtml;

            // ---- Обработчики событий ----
            const toggleDrawerBtn = document.getElementById('cb-toggle-drawer');
            if (toggleDrawerBtn) {
                toggleDrawerBtn.addEventListener('click', () => {
                    isDrawerOpen = !isDrawerOpen;
                    st.setItem('CB_DrawerOpen', isDrawerOpen ? '1' : '0');
                    render();
                });
            }

            const sideToggleBtn = document.getElementById('cb-toggle-side');
            if (sideToggleBtn) {
                sideToggleBtn.addEventListener('click', () => {
                    mySide = activeSide === 'left' ? 'right' : 'left';
                    st.setItem('CB_MySide', mySide);
                    render();
                });
            }

            root.querySelectorAll('.cb-tab').forEach(t => {
                t.addEventListener('click', () => {
                    activeTab = t.getAttribute('data-tab');
                    st.setItem('CB_ActiveTab', activeTab);
                    render();
                });
            });

            root.querySelectorAll('.cb-micro-cmd').forEach(btn => {
                btn.addEventListener('click', () => {
                    const cmd = btn.getAttribute('data-cmd');
                    const act = btn.getAttribute('data-action');
                    if (cmd) appendToChat(`${cmd} `);
                    else if (act === 'reset') {
                        sess.removeItem(getBattleKey('FadedNicks'));
                        render();
                    }
                });
            });

            root.querySelectorAll('.cb-micro-row').forEach(row => {
                row.addEventListener('click', () => {
                    const nick = row.getAttribute('data-nick');
                    if (nick) appendToChat(`${nick}: `, true, nick);
                });
            });

            root.querySelectorAll('.cb-intel-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const txt = btn.getAttribute('data-chat-text');
                    if (txt) appendToChat(`${txt} `);
                });
            });

            root.querySelectorAll('.cb-r-btn[data-team]').forEach(b => {
                b.addEventListener('click', () => {
                    radarTeam = b.getAttribute('data-team');
                    st.setItem('RadarTeam', radarTeam);
                    render();
                });
            });

            root.querySelectorAll('.cb-r-btn[data-r]').forEach(b => {
                b.addEventListener('click', () => {
                    radarRange = parseInt(b.getAttribute('data-r'), 10);
                    st.setItem('RadarRange', String(radarRange));
                    render();
                });
            });

            const toggleArtCatalogBtn = document.getElementById('cb-toggle-art-catalog');
            if (toggleArtCatalogBtn) {
                toggleArtCatalogBtn.addEventListener('click', () => {
                    isArtCatalogOpen = !isArtCatalogOpen;
                    st.setItem('CB_ArtCatalogOpen', isArtCatalogOpen ? '1' : '0');
                    render();
                });
            }

            const customRInput = document.getElementById('cb-radar-custom-r');
            if (customRInput) {
                customRInput.addEventListener('change', () => {
                    const val = parseInt(customRInput.value, 10);
                    if (!isNaN(val) && val > 0) {
                        radarRange = val;
                        st.setItem('RadarRange', String(radarRange));
                        render();
                    }
                });
            }

            root.querySelectorAll('.cb-apply-rep-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const r = parseInt(btn.getAttribute('data-r'), 10);
                    const team = btn.getAttribute('data-team');
                    if (!isNaN(r)) {
                        radarRange = r;
                        st.setItem('RadarRange', String(radarRange));
                        radarTeam = team;
                        st.setItem('RadarTeam', radarTeam);
                        isDrawerOpen = true;
                        activeTab = 'radar';
                        render();
                    }
                });
            });



        };

        render();

        // Хоткей Alt+Z для моментального раскрытия/скрытия шторки
        window.addEventListener('keydown', (e) => {
            if (e.altKey && (e.code === 'KeyZ' || e.key === 'z' || e.key === 'я')) {
                e.preventDefault();
                isDrawerOpen = !isDrawerOpen;
                st.setItem('CB_DrawerOpen', isDrawerOpen ? '1' : '0');
                render();
            }
        });

        let renderTimeout = null;
        let isRendering = false;
        let observer = null;

        const scheduleRender = () => {
            if (isRendering || document.hidden) return;
            if (renderTimeout) clearTimeout(renderTimeout);
            renderTimeout = setTimeout(() => {
                if (isRendering) return;
                isRendering = true;
                try {
                    render();
                } catch (e) {
                    console.error('[CoordBattle 2.8] Ошибка рендера:', e);
                } finally {
                    if (observer) observer.takeRecords();
                    isRendering = false;
                }
            }, 350);
        };

        const battleNodes = [
            document.getElementById('left_users_block0'),
            document.getElementById('right_users_block0'),
            document.getElementById('chatlog_block0')
        ].filter(Boolean);

        const isBattleMutation = (m) => {
            if (!m || !m.target) return false;
            if (root.contains(m.target)) return false;
            if (m.target.classList && m.target.classList.contains('cb-inline-hit-badge')) return false;
            if (m.target.querySelector && m.target.querySelector('.cb-inline-hit-badge') && m.addedNodes && m.addedNodes.length === 1 && m.addedNodes[0].classList && m.addedNodes[0].classList.contains('cb-inline-hit-badge')) return false;
            if (battleNodes.length > 0) return true;
            const id = m.target.id || '';
            if (id.includes('chattimeline') || id.includes('hpdiv') || id.includes('apdiv') || id.includes('menav')) return false;
            return true;
        };

        observer = new MutationObserver((mutations) => {
            if (isRendering) return;
            if (!mutations.some(isBattleMutation)) return;
            scheduleRender();
        });

        if (battleNodes.length > 0) {
            battleNodes.forEach(node => observer.observe(node, { childList: true, subtree: true }));
        } else {
            observer.observe(document.body || document.documentElement, { childList: true, subtree: true });
        }

        // Повторные рендеры сразу после старта (на случай асинхронной догрузки списков бойцов до 1-го хода)
        setTimeout(scheduleRender, 500);
        setTimeout(scheduleRender, 1500);

        if (window.$ && window.$(document).ajaxComplete) {
            window.$(document).ajaxComplete((event, xhr, settings) => {
                if (settings.url && (settings.url.includes('warlog') || settings.url.includes('b.php'))) {
                    scheduleRender();
                }
            });
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
