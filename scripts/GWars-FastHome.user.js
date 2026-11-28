// ==UserScript==
// @name         GWars FastHome (Auto Fly Home)
// @namespace    https://tramfius.ru/
// @version      1.0.5
// @description  Добавляет кнопку ДОМОЙ в верхнюю панель навигации и автоматически отправляет персонажа в сектор с домом (по GPS или пошагово по карте с ожиданием таймера). ПКМ по кнопке — выбор дома/координат.
// @author       ziller aka Хам_трамвайный
// @match        https://*.gwars.io/*
// @grant        none
// @run-at       document-end
// @updateURL    https://tramfius.ru/scripts/GWars-FastHome.user.js
// @downloadURL  https://tramfius.ru/scripts/GWars-FastHome.user.js
// ==/UserScript==

(function () {
    'use strict';

    const STORAGE_KEY = 'gw_fasthome_cfg_v1';
    let abortFlag = false;
    let isFlying = false;

    const loadCfg = () => {
        try {
            return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
        } catch {
            return {};
        }
    };

    const saveCfg = (cfg) => {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
    };

    const showToast = (msg, opts = {}) => {
        const { isErr = false, persist = false, showStop = false, showSettings = false } = opts;
        let el = document.querySelector('#gwfh-toast');
        if (!el) {
            el = document.createElement('div');
            el.id = 'gwfh-toast';
            document.body.appendChild(el);
        }
        el.style.cssText = `position:fixed;bottom:14px;right:14px;z-index:99999;padding:9px 14px;border-radius:8px;font:12px/1.4 sans-serif;color:#fff;background:${isErr ? '#b91c1c' : '#0055b3'};box-shadow:0 4px 14px rgba(0,0,0,.35);display:flex;align-items:center;gap:10px;max-width:420px;`;
        el.innerHTML = '';

        const span = document.createElement('span');
        span.textContent = msg;
        el.appendChild(span);

        if (showStop) {
            const stopBtn = document.createElement('button');
            stopBtn.textContent = 'Стоп';
            stopBtn.style.cssText = 'background:#dc2626;color:#fff;border:0;border-radius:5px;padding:3px 8px;cursor:pointer;font:bold 11px sans-serif;';
            stopBtn.onclick = () => {
                abortFlag = true;
                showToast('Перелёт отменён пользователем', { isErr: true });
            };
            el.appendChild(stopBtn);
        }

        if (showSettings) {
            const cfgBtn = document.createElement('button');
            cfgBtn.textContent = '⚙';
            cfgBtn.title = 'Настройки дома';
            cfgBtn.style.cssText = 'background:rgba(255,255,255,.2);color:#fff;border:0;border-radius:5px;padding:3px 7px;cursor:pointer;font:12px sans-serif;';
            cfgBtn.onclick = openSettingsModal;
            el.appendChild(cfgBtn);
        }

        clearTimeout(el._timer);
        if (!persist) {
            el._timer = setTimeout(() => el.remove(), 4000);
        }
    };

    const fetchDoc = async (url) => {
        const r = await fetch(url, { credentials: 'same-origin' });
        const buf = await r.arrayBuffer();
        const html = new TextDecoder('windows-1251').decode(buf);
        return { doc: new DOMParser().parseFromString(html, 'text/html'), html, url: r.url };
    };

    const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

    const detectMyId = async () => {
        const cfg = loadCfg();
        if (cfg.myId) return cfg.myId;

        const headerLink =
            document.querySelector('.gw-header-col2 a[href*="/info.php?id="]') ||
            document.querySelector('a[href*="/info.php?id="][style*="font-weight:bold"]') ||
            document.querySelector('nobr a[href*="/info.php?id="]');
        if (headerLink) {
            const m = (headerLink.getAttribute('href') || '').match(/id=(\d+)/);
            if (m) {
                cfg.myId = m[1];
                saveCfg(cfg);
                return m[1];
            }
        }

        try {
            const { doc } = await fetchDoc('/me.php');
            const link = doc.querySelector('a[href*="info.php?id="], a[href*="info.realty.php?id="]');
            const m = link && (link.getAttribute('href') || '').match(/id=(\d+)/);
            if (m) {
                cfg.myId = m[1];
                saveCfg(cfg);
                return m[1];
            }
        } catch {
            // ignore
        }
        return null;
    };

    const extractLocationInfo = (docOrEl, baseText = '') => {
        const text = (baseText || docOrEl?.innerText || '').replace(/\s+/g, ' ');
        const mapLink = docOrEl?.querySelector?.('a[href*="map.php"]');
        const xyMatch = text.match(/\b(\d{2,3})\s*[xх×]\s*(\d{2,3})\b/i);
        let sxy = xyMatch ? `${xyMatch[1]}x${xyMatch[2]}` : '';
        if (!sxy && mapLink) {
            const mh = mapLink.getAttribute('href') || '';
            const sx = mh.match(/sx=(\d+)/);
            const sy = mh.match(/sy=(\d+)/);
            if (sx && sy) sxy = `${sx[1]}x${sy[1]}`;
        }

        let sectorName = '';
        if (mapLink && mapLink.textContent.trim()) {
            sectorName = mapLink.textContent.trim().replace(/\s+/g, ' ');
        } else {
            const secMatch = text.match(/(\[[A-ZА-Я0-9]+\]\s*[^\n\r\t|()]{2,35})/i);
            if (secMatch) sectorName = secMatch[1].replace(/\s+/g, ' ').trim();
        }

        const ISLAND_MAP = {
            G: '[G] Ganja Island',
            Z: '[Z] Z-Lands',
            O: '[O] Outland',
            P: '[P] Palm Island',
            S: '[S] Santa Maria'
        };
        let island = '';
        const fullIslMatch = text.match(/(Ganja\s*Island|Z-Lands|Outland|Palm\s*Island|Overlord\s*Point|Santa\s*Maria)/i);
        const tagIslMatch = text.match(/\[([GZOPS])\]/i);
        if (fullIslMatch) {
            island = tagIslMatch ? `[${tagIslMatch[1].toUpperCase()}] ${fullIslMatch[1]}` : fullIslMatch[1];
        } else if (tagIslMatch) {
            island = ISLAND_MAP[tagIslMatch[1].toUpperCase()] || `[${tagIslMatch[1].toUpperCase()}]`;
        }

        return { sxy, sectorName, island };
    };

    const parseHousesFromRealty = async (myId) => {
        if (!myId) return [];
        const { doc } = await fetchDoc(`/info.realty.php?id=${myId}`);
        const houses = [];
        const seenIds = new Set();
        const rows = Array.from(doc.querySelectorAll('tr'));
        for (const tr of rows) {
            const objLink = tr.querySelector('a[href*="object.php?id="]');
            if (!objLink) continue;
            const rowText = tr.innerText || '';
            const objHref = objLink.getAttribute('href') || '';
            const idMatch = objHref.match(/id=(\d+)/);
            if (!idMatch || seenIds.has(idMatch[1])) continue;
            seenIds.add(idMatch[1]);

            const loc = extractLocationInfo(tr, rowText);
            const isHouse = /частный\s*дом|дом|house|home/i.test(rowText);
            houses.push({
                objectId: idMatch[1],
                name: objLink.textContent.trim() || `Объект #${idMatch[1]}`,
                island: loc.island,
                sectorName: loc.sectorName,
                sxy: loc.sxy,
                isHouse,
                desc: rowText.replace(/\s+/g, ' ').trim().slice(0, 90)
            });
        }

        // Добираем остров, сектор и реальное название объекта с /object.php?id=...
        await Promise.all(houses.map(async (h) => {
            if (h.island && h.sectorName && h.sxy) return;
            try {
                const { doc: objDoc } = await fetchDoc(`/object.php?id=${h.objectId}`);
                const bodyTxt = objDoc.body?.innerText || '';
                const objLoc = extractLocationInfo(objDoc, bodyTxt);
                if (!h.sxy && objLoc.sxy) h.sxy = objLoc.sxy;
                if (!h.sectorName && objLoc.sectorName) h.sectorName = objLoc.sectorName;
                if (!h.island && objLoc.island) h.island = objLoc.island;

                // Если в realty было просто "Частный дом", пробуем взять имя дома со страницы объекта
                const titleEl = objDoc.querySelector('h1, font[size="+1"] b, td.greenbrightbg b, b');
                const customName = titleEl?.textContent?.trim();
                if (customName && customName.length >= 2 && customName.length <= 45 && !/^(частный дом|недвижимость|информация|ошибка)/i.test(customName)) {
                    if (/^частный\s*дом$/i.test(h.name)) {
                        h.name = customName;
                    }
                }
            } catch {
                // ignore
            }
        }));

        // Сначала частные дома, потом остальные объекты с координатами
        houses.sort((a, b) => (b.isHouse ? 1 : 0) - (a.isHouse ? 1 : 0));
        return houses;
    };

    const ensureTargetHouse = async () => {
        const cfg = loadCfg();
        if (cfg.target && (cfg.target.sxy || cfg.target.objectId)) {
            return cfg.target;
        }
        const myId = await detectMyId();
        const houses = await parseHousesFromRealty(myId);
        if (houses.length) {
            cfg.houses = houses;
            cfg.target = houses.find((h) => h.isHouse && h.sxy) || houses.find((h) => h.sxy) || houses[0];
            saveCfg(cfg);
            return cfg.target;
        }
        return null;
    };

    const isInBattle = (doc, rawHtml) => {
        const bodyTxt = doc.body?.innerText || '';
        return /подали заявку на бой|вы находитесь в бою/i.test(bodyTxt) || /b\.php\?bid=|var bid=/i.test(rawHtml);
    };

    const parseCurrentSectorName = (doc) => {
        const bodyTxt = doc.body?.innerText || '';
        const m = bodyTxt.match(/Вы находитесь в секторе\s*[»>]*\s*([^\n\r]+)/i);
        return m ? m[1].replace(/\s+/g, ' ').trim() : '';
    };

    const parseCurrentPos = (doc, rawHtml) => {
        // 1. Ссылка или текст рядом с "Вы находитесь в секторе"
        const curSecEl = Array.from(doc.querySelectorAll('b, td, div, span')).find((el) =>
            el.children.length <= 3 && /Вы находитесь в секторе/i.test(el.textContent || '')
        );
        if (curSecEl) {
            const secLink = curSecEl.querySelector('a[href*="sx="][href*="sy="]');
            if (secLink) {
                const h = secLink.getAttribute('href') || '';
                const sx = h.match(/sx=(\d{2,3})/);
                const sy = h.match(/sy=(\d{2,3})/);
                if (sx && sy) return { x: +sx[1], y: +sy[1] };
            }
            const mTxt = (curSecEl.textContent || '').match(/[\[\(](\d{2,3})\s*[xх×]\s*(\d{2,3})[\]\)]/i);
            if (mTxt) return { x: +mTxt[1], y: +mTxt[2] };
        }

        // 2. Явные JS-переменные (исключая query-параметры ?sx= в ссылках)
        const jsSx = rawHtml.match(/\b(?:var|let|const)\s+(?:cur_?sx|sector_?x|sx)\s*=\s*['"]?(\d{2,3})['"]?/i);
        const jsSy = rawHtml.match(/\b(?:var|let|const)\s+(?:cur_?sy|sector_?y|sy)\s*=\s*['"]?(\d{2,3})['"]?/i);
        if (jsSx && jsSy) return { x: +jsSx[1], y: +jsSy[1] };

        // 3. По соседним стрелкам перелёта map.move.php (без gps=1 и seaway=1)
        const neighborCoords = [];
        const links = Array.from(doc.querySelectorAll('a[href*="map.move.php"]')).filter((a) => {
            const h = a.getAttribute('href') || '';
            return !h.includes('gps=1') && !h.includes('seaway=1');
        });
        for (const a of links) {
            const href = a.getAttribute('href') || '';
            const mSxy = href.match(/sxy=(\d{2,3})x(\d{2,3})/i);
            if (mSxy) neighborCoords.push({ x: +mSxy[1], y: +mSxy[2] });
            const mSx = href.match(/sx=(\d{2,3})/);
            const mSy = href.match(/sy=(\d{2,3})/);
            if (mSx && mSy) neighborCoords.push({ x: +mSx[1], y: +mSy[1] });
        }
        if (neighborCoords.length >= 4) {
            const xs = neighborCoords.map((c) => c.x);
            const ys = neighborCoords.map((c) => c.y);
            const cx = Math.round((Math.min(...xs) + Math.max(...xs)) / 2);
            const cy = Math.round((Math.min(...ys) + Math.max(...ys)) / 2);
            return { x: cx, y: cy };
        }
        return null;
    };

    const parseWaitSeconds = (doc, rawHtml) => {
        const bodyTxt = doc.body?.innerText || '';
        const mTxt = bodyTxt.match(/(?:осталось|прибытие через|лететь еще|через)\s*(\d+)\s*(?:сек|с\.?)/i);
        if (mTxt) return Math.min(180, Math.max(1, parseInt(mTxt[1], 10)));

        const mJs = rawHtml.match(/(?:left_?time|timer|countdown|seconds|move_?time)\s*[:=]\s*(\d+)/i);
        if (mJs) return Math.min(180, Math.max(1, parseInt(mJs[1], 10)));

        if (/вы летите|в пути|перемещение/i.test(bodyTxt)) return 10;
        return 0;
    };

    const waitTimerWithToast = async (sec, label) => {
        for (let left = sec; left > 0; left--) {
            if (abortFlag) return false;
            showToast(`${label} (осталось ${left} сек...)`, { persist: true, showStop: true });
            await sleep(1000);
        }
        return !abortFlag;
    };

    const tryGpsFly = (doc, target) => {
        const { sxy, objectId, sectorName } = target;

        // 1. Ищем точную ссылку GPS в #listmap_sector_select по названию сектора
        if (sectorName) {
            const cleanSec = sectorName.replace(/^\[[GZOPS]\]\s*/i, '').trim().toLowerCase();
            const rows = Array.from(doc.querySelectorAll('#listmap_sector_select [onclick], #listmap_sector_select a'));
            for (const el of rows) {
                const txt = (el.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
                if (!txt.includes(cleanSec)) continue;
                const oc = el.getAttribute('onclick') || '';
                const href = el.getAttribute('href') || '';
                const urlM = oc.match(/['"]([^'"]*map\.move\.php[^'"]*)['"]/i) || href.match(/(.*map\.move\.php.*)/i);
                if (urlM) {
                    return new URL(urlM[1], location.origin).toString();
                }
            }
        }

        // 2. Ищем прямую ссылку gps=1 на /map.php
        const gpsLinks = Array.from(doc.querySelectorAll('a[href*="map.move.php"][href*="gps=1"]'));
        const direct = gpsLinks.find((a) => {
            const h = a.getAttribute('href') || '';
            return (sxy && h.includes(`sxy=${sxy}`)) || (objectId && h.includes(`o.${objectId}`));
        });
        if (direct) {
            return new URL(direct.getAttribute('href'), location.origin).toString();
        }

        // 3. Fallback: стандартный GPS URL
        if (sxy) {
            return `${location.origin}/map.move.php?gps=1&sxy=${encodeURIComponent(sxy)}${objectId ? `&sr=o.${encodeURIComponent(objectId)}` : ''}&md=168`;
        }
        return null;
    };

    const pickBestStepUrl = (doc, targetX, targetY) => {
        const links = Array.from(doc.querySelectorAll('a[href*="map.move.php"]')).filter((a) => {
            const h = a.getAttribute('href') || '';
            return !h.includes('seaway=1') && !h.includes('gps=1');
        });

        let best = null;
        let bestDist = Infinity;

        for (const a of links) {
            const h = a.getAttribute('href') || '';
            let nx = null;
            let ny = null;
            const mSxy = h.match(/sxy=(\d{2,3})x(\d{2,3})/i);
            const mSx = h.match(/sx=(\d{2,3})/);
            const mSy = h.match(/sy=(\d{2,3})/);
            const txtMatch = (a.title || a.textContent || '').match(/\b(\d{2,3})\s*[xх×]\s*(\d{2,3})\b/i);

            if (mSxy) {
                nx = +mSxy[1];
                ny = +mSxy[2];
            } else if (mSx && mSy) {
                nx = +mSx[1];
                ny = +mSy[1];
            } else if (txtMatch) {
                nx = +txtMatch[1];
                ny = +txtMatch[2];
            }
            if (nx === null || ny === null) continue;

            const dist = Math.hypot(targetX - nx, targetY - ny);
            if (dist < bestDist) {
                bestDist = dist;
                best = new URL(h, location.origin).toString();
            }
        }
        return best;
    };

    const flyHome = async () => {
        if (isFlying) {
            showToast('Перелёт уже выполняется...', { showStop: true, persist: true });
            return;
        }
        isFlying = true;
        abortFlag = false;

        try {
            showToast('Определяю сектор с домом...', { persist: true });
            const target = await ensureTargetHouse();
            if (!target || !target.sxy) {
                showToast('Дом не найден. Нажмите ⚙ (или ПКМ по кнопке ДОМОЙ) и укажите координаты.', {
                    isErr: true,
                    showSettings: true
                });
                return;
            }

            const [tx, ty] = target.sxy.split('x').map(Number);
            const cfg = loadCfg();

            let mapRes = location.pathname === '/map.php'
                ? { doc: document, html: document.documentElement.innerHTML }
                : await fetchDoc('/map.php');

            if (isInBattle(mapRes.doc, mapRes.html)) {
                showToast('Нельзя лететь: вы в бою или подали заявку', { isErr: true });
                return;
            }

            // Проверка: вдруг уже в нужном секторе (строго по координатам или названию текущего сектора)
            const startPos = parseCurrentPos(mapRes.doc, mapRes.html);
            const curSecName = parseCurrentSectorName(mapRes.doc);
            const sameSectorByName = Boolean(
                target.sectorName && curSecName &&
                curSecName.toLowerCase().includes(target.sectorName.replace(/^\[[GZOPS]\]\s*/i, '').toLowerCase())
            );
            if ((startPos && startPos.x === tx && startPos.y === ty) || sameSectorByName) {
                showToast(`Вы уже в секторе ${curSecName || target.sxy}!`);
                if (cfg.openAfter && target.objectId) location.href = `/object.php?id=${target.objectId}`;
                return;
            }

            // Проверка острова: если дом на другом острове — предупреждаем сразу
            const curIslM = curSecName.match(/\[([GZOPS])\]/i);
            const tgtIslM = (target.island || target.sectorName || '').match(/\[([GZOPS])\]/i);
            if (curIslM && tgtIslM && curIslM[1].toUpperCase() !== tgtIslM[1].toUpperCase()) {
                showToast(`Дом на другом острове [${tgtIslM[1].toUpperCase()}], а вы на [${curIslM[1].toUpperCase()}]. Нужен порт!`, {
                    isErr: true,
                    showSettings: true
                });
                return;
            }

            // 1. Прямой GPS-перелёт через реальный переход (location.href), без фейковых таймеров
            const gpsUrl = tryGpsFly(mapRes.doc, target);
            if (gpsUrl) {
                showToast(`Отправляю по GPS в [${target.sxy}]...`);
                location.href = gpsUrl;
                return;
            }

            // 2. Пошаговый перелёт по карте
            for (let step = 1; step <= 30; step++) {
                if (abortFlag) return;
                const pos = parseCurrentPos(mapRes.doc, mapRes.html);
                const stepSecName = parseCurrentSectorName(mapRes.doc);
                if (pos && pos.x === tx && pos.y === ty) {
                    showToast(`Прибыли домой в [${target.sxy}]!`);
                    location.href = (cfg.openAfter && target.objectId) ? `/object.php?id=${target.objectId}` : '/map.php';
                    return;
                }
                if (target.sectorName && stepSecName && stepSecName.toLowerCase().includes(target.sectorName.replace(/^\[[GZOPS]\]\s*/i, '').toLowerCase())) {
                    showToast(`Прибыли домой в ${stepSecName}!`);
                    location.href = (cfg.openAfter && target.objectId) ? `/object.php?id=${target.objectId}` : '/map.php';
                    return;
                }

                const stepUrl = pickBestStepUrl(mapRes.doc, tx, ty);
                if (!stepUrl) {
                    showToast(`Не удалось проложить маршрут с карты в [${target.sxy}] (возможно, нужен порт/другой остров).`, {
                        isErr: true,
                        showSettings: true
                    });
                    return;
                }

                showToast(`Шаг ${step}: лечу к [${target.sxy}]...`, { persist: true, showStop: true });
                const stepRes = await fetchDoc(stepUrl);
                const waitSec = parseWaitSeconds(stepRes.doc, stepRes.html);
                if (waitSec > 0) {
                    const ok = await waitTimerWithToast(waitSec + 1, `Шаг ${step} → [${target.sxy}]`);
                    if (!ok) return;
                }
                mapRes = await fetchDoc('/map.php');
            }

            showToast('Превышен лимит шагов автоперелёта (30)', { isErr: true });
        } catch (err) {
            showToast('Ошибка автоперелёта: ' + err.message, { isErr: true });
        } finally {
            isFlying = false;
        }
    };

    const openSettingsModal = async () => {
        const old = document.getElementById('gwfh-modal');
        if (old) old.remove();

        const cfg = loadCfg();
        const formatLoc = (h) => {
            if (!h) return '';
            const parts = [];
            if (h.island) parts.push(h.island);
            if (h.sectorName && (!h.island || !h.island.includes(h.sectorName))) {
                parts.push(h.sectorName.replace(/^\[[GZOPS]\]\s*/i, ''));
            }
            return parts.join(' · ');
        };

        const modal = document.createElement('div');
        modal.id = 'gwfh-modal';
        modal.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;font:13px/1.4 sans-serif;';

        const box = document.createElement('div');
        box.style.cssText = 'background:#1e293b;color:#f8fafc;padding:16px 18px;border-radius:10px;width:360px;max-width:92vw;box-shadow:0 10px 30px rgba(0,0,0,.5);';
        box.innerHTML = `
            <div style="font-weight:bold;font-size:15px;margin-bottom:10px;color:#60a5fa;">GWars FastHome — Настройки</div>
            <div style="margin-bottom:8px;">
                <label style="display:block;font-size:11px;color:#94a3b8;margin-bottom:3px;">Найденная недвижимость:</label>
                <select id="gwfh-select" style="width:100%;padding:5px;border-radius:5px;background:#0f172a;color:#fff;border:1px solid #334155;"></select>
                <div id="gwfh-sector-label" style="font-size:11px;color:#38bdf8;margin-top:4px;">${cfg.target && (cfg.target.island || cfg.target.sectorName) ? `Локация: ${formatLoc(cfg.target)}${cfg.target.sxy ? ` (${cfg.target.sxy})` : ''}` : ''}</div>
            </div>
            <div style="display:flex;gap:8px;margin-bottom:8px;">
                <div style="flex:1;">
                    <label style="display:block;font-size:11px;color:#94a3b8;margin-bottom:3px;">Сектор (напр. 51x52):</label>
                    <input id="gwfh-sxy" type="text" value="${cfg.target?.sxy || ''}" placeholder="51x52" style="width:100%;box-sizing:border-box;padding:5px;border-radius:5px;background:#0f172a;color:#fff;border:1px solid #334155;">
                </div>
                <div style="flex:1;">
                    <label style="display:block;font-size:11px;color:#94a3b8;margin-bottom:3px;">ID дома (object.php):</label>
                    <input id="gwfh-oid" type="text" value="${cfg.target?.objectId || ''}" placeholder="181172" style="width:100%;box-sizing:border-box;padding:5px;border-radius:5px;background:#0f172a;color:#fff;border:1px solid #334155;">
                </div>
            </div>
            <label style="display:flex;align-items:center;gap:6px;margin-bottom:12px;font-size:12px;cursor:pointer;">
                <input id="gwfh-open" type="checkbox" ${cfg.openAfter ? 'checked' : ''}>
                Открывать страницу дома по прилёте
            </label>
            <div style="display:flex;justify-content:space-between;gap:8px;">
                <button id="gwfh-refresh" style="padding:6px 10px;border-radius:6px;border:0;background:#334155;color:#fff;cursor:pointer;">Обновить список</button>
                <div style="display:flex;gap:6px;">
                    <button id="gwfh-cancel" style="padding:6px 10px;border-radius:6px;border:0;background:#475569;color:#fff;cursor:pointer;">Закрыть</button>
                    <button id="gwfh-save" style="padding:6px 12px;border-radius:6px;border:0;background:#2563eb;color:#fff;font-weight:bold;cursor:pointer;">Сохранить</button>
                </div>
            </div>
        `;
        modal.appendChild(box);
        document.body.appendChild(modal);

        const sel = box.querySelector('#gwfh-select');
        const secLabel = box.querySelector('#gwfh-sector-label');
        const fillSelect = (list) => {
            sel.innerHTML = '<option value="">— выбрать или ввести вручную —</option>';
            for (const h of list) {
                const opt = document.createElement('option');
                opt.value = JSON.stringify(h);
                const loc = formatLoc(h);
                opt.textContent = `${h.name}${loc ? ` — ${loc}` : ''} (${h.sxy || 'без коорд.'}) [#${h.objectId}]`;
                if (cfg.target?.objectId === h.objectId) opt.selected = true;
                sel.appendChild(opt);
            }
        };

        fillSelect(cfg.houses || []);

        sel.onchange = () => {
            if (!sel.value) {
                secLabel.textContent = '';
                return;
            }
            const h = JSON.parse(sel.value);
            box.querySelector('#gwfh-sxy').value = h.sxy || '';
            box.querySelector('#gwfh-oid').value = h.objectId || '';
            const loc = formatLoc(h);
            secLabel.textContent = loc ? `Локация: ${loc}${h.sxy ? ` (${h.sxy})` : ''}` : '';
        };

        box.querySelector('#gwfh-refresh').onclick = async () => {
            box.querySelector('#gwfh-refresh').textContent = 'Загрузка...';
            const myId = await detectMyId();
            const houses = await parseHousesFromRealty(myId);
            const c = loadCfg();
            c.houses = houses;
            saveCfg(c);
            fillSelect(houses);
            box.querySelector('#gwfh-refresh').textContent = 'Обновить список';
        };

        box.querySelector('#gwfh-cancel').onclick = () => modal.remove();
        modal.onclick = (e) => { if (e.target === modal) modal.remove(); };

        box.querySelector('#gwfh-save').onclick = () => {
            const sxy = box.querySelector('#gwfh-sxy').value.trim().replace(/[х×]/i, 'x');
            const objectId = box.querySelector('#gwfh-oid').value.trim();
            const openAfter = box.querySelector('#gwfh-open').checked;
            const c = loadCfg();
            const matched = (c.houses || []).find((h) => h.objectId === objectId);
            c.target = {
                sxy,
                objectId,
                name: matched?.name || sxy,
                island: matched?.island || '',
                sectorName: matched?.sectorName || ''
            };
            c.openAfter = openAfter;
            saveCfg(c);
            modal.remove();
            const loc = formatLoc(c.target);
            showToast(`Сохранено: ${c.target.name || sxy}${loc ? ` — ${loc}` : ''} [${sxy}]`);
        };
    };

    const ensureHomeButton = () => {
        if (document.getElementById('gwfh-home-btn')) return;

        // Вставляем после кнопки АУТ (если есть FastOutland) или после ссылки Карта
        const anchor =
            document.getElementById('gwfo-aut-btn') ||
            document.querySelector('a[href*="/map.php"]') ||
            document.querySelector('a[href*="map.php"]');
        if (!anchor || !anchor.parentNode) return;

        const sep = document.createTextNode(' | ');
        const btn = document.createElement('a');
        btn.id = 'gwfh-home-btn';
        btn.href = '#fasthome';
        btn.textContent = 'ДОМОЙ';
        btn.title = 'ЛКМ: автоперелёт в сектор с домом | ПКМ: настройки дома';
        btn.style.cssText = 'color:#0055b3;font-weight:bold;text-decoration:none;';
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            flyHome();
        });
        btn.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            openSettingsModal();
        });

        anchor.parentNode.insertBefore(sep, anchor.nextSibling);
        anchor.parentNode.insertBefore(btn, sep.nextSibling);
    };

    ensureHomeButton();
})();
