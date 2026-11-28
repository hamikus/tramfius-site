// ==UserScript==
// @name         GWars GrenadeHelper
// @namespace    https://tramfius.ru/
// @version      1.2.2
// @description  Автономный оптимизированный помощник для броска ручной гранаты с пояса в бою GWars.io: автодетект гранаты и радиуса (1-5), дальность до 20+ шагов, учет союзников, подсветка сплеша без лагов.
// @author       ziller aka Хам_трамвайный
// @match        https://*.gwars.io/warlog.php*
// @match        https://*.gwars.io/b0/b.php*
// @match        http://*.gwars.io/warlog.php*
// @match        http://*.gwars.io/b0/b.php*
// @grant        none
// @run-at       document-end
// @updateURL    https://tramfius.ru/scripts/GWars-GrenadeHelper.user.js
// @downloadURL  https://tramfius.ru/scripts/GWars-GrenadeHelper.user.js
// ==/UserScript==

(function () {
    'use strict';

    if (window.__GWGrenadeHelperLoaded) return;
    window.__GWGrenadeHelperLoaded = true;

    const st = localStorage;

    const BELT_GRENADE_DB = {
        // Боевые (осколочные / зажигательные / термобарические) — актуальные ТТХ с gwars.io/item.php
        'r10':           { name: 'R10 HG',            radius: 2, range: 20, type: 'bomb' },
        'me85':          { name: 'ME-85 Frag Grenade',radius: 2, range: 17, type: 'bomb' },
        'fg8bd':         { name: 'Mk-8 Black Dust',   radius: 2, range: 16, type: 'bomb' },
        'fg7':           { name: 'Mk-7 Frag Grenade', radius: 1, range: 12, type: 'bomb' },
        'hg84':          { name: 'HG-84',             radius: 1, range: 12, type: 'bomb' },
        'fg6':           { name: 'Mk-6 Frag Grenade', radius: 1, range: 10, type: 'bomb' },
        'hg78':          { name: 'HG-78',             radius: 1, range: 10, type: 'bomb' },
        'hellsbreath':   { name: 'HellsBreath',       radius: 1, range: 10, type: 'bomb' },
        'napalm':        { name: 'Напалм',            radius: 2, range: 10, type: 'bomb' },
        'm34ph':         { name: 'M34 Ph',            radius: 2, range: 8,  type: 'bomb' },
        'm3':            { name: 'M3',                radius: 2, range: 8,  type: 'bomb' },
        'anm14':         { name: 'M14 Thermite',      radius: 1, range: 8,  type: 'bomb' },
        'm67':           { name: 'M67',               radius: 0, range: 8,  type: 'bomb' },
        'rgn':           { name: 'РГН',               radius: 0, range: 8,  type: 'bomb' },
        'fg3l':          { name: 'Frag Grenade MK-3', radius: 2, range: 6,  type: 'bomb' },
        'rgo':           { name: 'РГО-1',             radius: 2, range: 6,  type: 'bomb' },
        'molotov':       { name: 'Коктейль Молотова', radius: 1, range: 6,  type: 'bomb' },
        'rkg3':          { name: 'РКГ-3',             radius: 0, range: 6,  type: 'bomb' },
        'mdn':           { name: 'MDN',               radius: 3, range: 5,  type: 'bomb' },
        'rgd5':          { name: 'РГД-5',             radius: 1, range: 5,  type: 'bomb' },
        'grenade_f1':    { name: 'Граната F-1',       radius: 2, range: 3,  type: 'bomb' },
        'f1':            { name: 'Граната F-1',       radius: 2, range: 3,  type: 'bomb' },
        'rg42':          { name: 'РГ-42',             radius: 1, range: 5,  type: 'bomb' },
        'm26':           { name: 'M26',               radius: 1, range: 6,  type: 'bomb' },
        // Специальные (EMP / дым / свет)
        'emp_a':         { name: 'EMP-A',             radius: 0, range: 20, type: 'emp' },
        'emp_irs':       { name: 'EMP-IRS',           radius: 0, range: 10, type: 'emp' },
        'emp_s':         { name: 'EMP-S',             radius: 0, range: 10, type: 'emp' },
        'emp_ir':        { name: 'EMP-IR',            radius: 0, range: 10, type: 'emp' },
        'emp':           { name: 'EMP',               radius: 0, range: 10, type: 'emp' },
        'irs':           { name: 'IRS',               radius: 0, range: 10, type: 'emp' },
        'grenade_dg1':   { name: 'ДГ-1',              radius: 0, range: 20, type: 'smoke' },
        'dg1':           { name: 'ДГ-1',              radius: 0, range: 20, type: 'smoke' },
        'l83a1':         { name: 'L83 A1 HG',         radius: 0, range: 20, type: 'smoke' },
        'm84':           { name: 'M84',               radius: 0, range: 16, type: 'smoke' },
        'rgd2m':         { name: 'РГД-2М',            radius: 0, range: 10, type: 'smoke' },
        'rgd2':          { name: 'РГД-2',             radius: 0, range: 10, type: 'smoke' },
        'smoke_g':       { name: 'Дымовая',           radius: 0, range: 10, type: 'smoke' },
        'lightsl':       { name: 'ОР-3С',             radius: 0, range: 38, type: 'flash' },
        'lightsm':       { name: 'ОР-2C',             radius: 0, range: 20, type: 'flash' },
        'lights':        { name: 'ОР-1',              radius: 0, range: 10, type: 'flash' },
        'lightst':       { name: 'ОР-1Т',             radius: 0, range: 10, type: 'flash' },
        'or3s':          { name: 'ОР-3С',             radius: 0, range: 38, type: 'flash' },
        'zarya':         { name: 'Заря',              radius: 0, range: 10, type: 'flash' },
        'light_grenade': { name: 'Световая',          radius: 0, range: 10, type: 'flash' },
        'flashbang':     { name: 'Flashbang',         radius: 0, range: 16, type: 'flash' }
    };

    const ITEM_CACHE_KEY = 'gw_gh_item_cache_v1';
    const CACHE_TTL_MS = 14 * 24 * 3600 * 1000;
    const loadItemCache = () => {
        try { return JSON.parse(st.getItem(ITEM_CACHE_KEY) || '{}'); } catch { return {}; }
    };
    const saveItemCache = (cache) => {
        try { st.setItem(ITEM_CACHE_KEY, JSON.stringify(cache)); } catch { /* ignore */ }
    };
    // Применяем уже спарсенные с gwars.io реальные радиусы
    (() => {
        const cache = loadItemCache();
        Object.keys(cache).forEach((id) => {
            if (BELT_GRENADE_DB[id] && cache[id] && typeof cache[id].radius === 'number') {
                BELT_GRENADE_DB[id].radius = cache[id].radius;
                if (cache[id].name) BELT_GRENADE_DB[id].name = cache[id].name;
            }
        });
    })();

    const pendingItemFetch = new Set();
    const fetchItemRadius = async (itemId) => {
        if (!itemId) return null;
        try {
            const resp = await fetch(`/item.php?item_id=${encodeURIComponent(itemId)}`, { credentials: 'same-origin' });
            const buf = await resp.arrayBuffer();
            const html = new TextDecoder('windows-1251').decode(buf);
            const txt = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
            const radMatch = txt.match(/Радиус(?:\s+поражения)?\s*:\s*(\d+)/i);
            const rngMatch = txt.match(/Дальность(?:\s+(?:броска|стрельбы))?\s*:\s*(\d+)/i);
            if (!radMatch) return null;
            const radius = parseInt(radMatch[1], 10);
            const range = rngMatch ? parseInt(rngMatch[1], 10) : null;
            const cache = loadItemCache();
            cache[itemId] = { radius, range, ts: Date.now() };
            saveItemCache(cache);
            if (BELT_GRENADE_DB[itemId]) {
                BELT_GRENADE_DB[itemId].radius = radius;
            }
            return { radius, range };
        } catch {
            return null;
        }
    };

    const ensureFreshGrenadeStats = (itemId, onUpdated) => {
        if (!itemId || pendingItemFetch.has(itemId)) return;
        const cache = loadItemCache();
        const entry = cache[itemId];
        if (entry && Date.now() - (entry.ts || 0) < CACHE_TTL_MS) return;
        pendingItemFetch.add(itemId);
        fetchItemRadius(itemId).then((res) => {
            pendingItemFetch.delete(itemId);
            if (res && typeof onUpdated === 'function') onUpdated(res);
        });
    };

    const escapeHtml = (s) => String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const parseCoordinate = (str) => {
        if (!str) return null;
        const m = /^(-?\d+)/.exec(str.trim());
        return m ? parseInt(m[1], 10) : null;
    };

    const injectStyles = () => {
        if (document.getElementById('gw-gh-styles')) return;
        const style = document.createElement('style');
        style.id = 'gw-gh-styles';
        style.textContent = `
            #gw-gh-root {
                font-family: Tahoma, Arial, sans-serif;
                font-size: 11px;
                margin: 4px 0;
                border: 1px solid #88a888;
                border-radius: 5px;
                background: #f8fff8;
                box-shadow: 0 1px 3px rgba(0,0,0,0.08);
                overflow: hidden;
            }
            .gw-gh-bar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 4px 8px;
                background: #e6f4ea;
                border-bottom: 1px solid #cce3d0;
                gap: 6px;
                flex-wrap: wrap;
            }
            .gw-gh-body { padding: 6px 8px; }
            .gw-gh-body.collapsed { display: none; }
            .gw-gh-controls {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 4px;
                margin-bottom: 6px;
            }
            .gw-gh-btn {
                border: 1px solid #94a3b8;
                background: #ffffff;
                color: #1e293b;
                border-radius: 3px;
                padding: 1px 6px;
                font-size: 11px;
                cursor: pointer;
                font-family: inherit;
            }
            .gw-gh-btn:hover { background: #f1f5f9; }
            .gw-gh-btn.active {
                background: #15803d;
                border-color: #166534;
                color: #ffffff;
                font-weight: bold;
            }
            .gw-gh-card {
                background: #ffffff;
                border: 1px solid #cbd5e1;
                border-radius: 4px;
                padding: 5px 7px;
            }
            .gw-gh-target-box {
                margin-top: 4px;
                padding: 4px 6px;
                background: #f8fafc;
                border: 1px solid #e2e8f0;
                border-radius: 4px;
                cursor: pointer;
            }
            .gw-gh-target-box:hover {
                border-color: #ef4444;
                background: #fff5f5;
            }
            .gw-gh-hit-pill {
                display: inline-block;
                background: #fee2e2;
                border: 1px solid #fca5a5;
                color: #991b1b;
                border-radius: 3px;
                padding: 0 4px;
                font-size: 10px;
                font-weight: 600;
                margin: 1px 3px 1px 0;
            }
            .gw-gh-alt-pill {
                display: inline-block;
                background: #f1f5f9;
                border: 1px solid #cbd5e1;
                color: #334155;
                border-radius: 3px;
                padding: 0 5px;
                font-size: 10px;
                cursor: pointer;
                margin: 2px 3px 0 0;
            }
            .gw-gh-alt-pill:hover {
                background: #e2e8f0;
                border-color: #94a3b8;
            }
            .gw-gh-epicenter {
                outline: 2px solid #dc2626 !important;
                background-color: #fee2e2 !important;
            }
            .gw-gh-splash {
                outline: 2px dashed #f97316 !important;
                background-color: #ffedd5 !important;
            }
        `;
        document.head.appendChild(style);
    };

    const init = () => {
        injectStyles();

        const getChatLog = () => document.getElementById('chatlog_block0') || document.querySelector('div[id*="chatlog_block"]');
        const chatForm = document.getElementById('message_to_warlog')
            ? document.getElementById('message_to_warlog').form
            : (document.querySelector('input[name="msg"]') ? document.querySelector('input[name="msg"]').form : null);

        let root = document.getElementById('gw-gh-root');
        if (!root) {
            root = document.createElement('div');
            root.id = 'gw-gh-root';
            const cbRoot = document.getElementById('coord-smart-root');
            if (cbRoot && cbRoot.parentNode) {
                cbRoot.parentNode.insertBefore(root, cbRoot.nextSibling);
            } else if (chatForm && chatForm.parentNode) {
                chatForm.parentNode.insertBefore(root, chatForm);
            } else {
                const logEl = getChatLog();
                if (logEl && logEl.parentNode) {
                    logEl.parentNode.insertBefore(root, logEl);
                } else {
                    const mainTable = document.querySelector('table.wbmap') || document.querySelector('table');
                    if (mainTable && mainTable.parentNode) mainTable.parentNode.insertBefore(root, mainTable);
                    else document.body.insertBefore(root, document.body.firstChild);
                }
            }
        }

        let isCollapsed = st.getItem('GW_GH_Collapsed') === '1';
        let mySide = st.getItem('GW_GH_Side') || 'left';
        let userRadius = parseInt(st.getItem('GW_GH_Radius') || '0', 10);
        let userRange = parseInt(st.getItem('GW_GH_Range') || '20', 10);
        let avoidAllies = st.getItem('GW_GH_AvoidAllies') !== '0';

        // Кэш состояния для исключения лишних перерисовок при тиках таймера
        let lastLogLen = -1;
        let cachedUsedGrenades = new Set();
        let lastRenderSignature = '';
        let cachedAllPlayers = [];
        let activeHighlighted = [];

        const getChatInput = () =>
            document.querySelector('input[name="msg"]') ||
            document.querySelector('input[name="newmessage"]');

        const sendToChat = (text) => {
            const inp = getChatInput();
            if (!inp) return;
            inp.value = (inp.value ? inp.value + ' ' : '') + text + ' ';
            inp.focus();
        };

        const parseSpentGrenades = () => {
            const logEl = getChatLog();
            const txt = logEl ? logEl.textContent : '';
            if (txt.length === lastLogLen) return cachedUsedGrenades;
            lastLogLen = txt.length;
            const used = new Set();
            const re = /([^\s:,[\]]+)(?:\s*\[\d+\])?[^\n]*?(?:бросил|метнул|кинул)[^\n]*?(?:гранату|свет|дым|ирис|грен|emp)/gi;
            let m;
            while ((m = re.exec(txt)) !== null) {
                used.add(m[1].trim().toLowerCase());
            }
            cachedUsedGrenades = used;
            return used;
        };

        const parsePlayerCard = (card, usedGrenades) => {
            const nickEl =
                card.querySelector('a[href*="/info.php?id="] b') ||
                card.querySelector('a[href*="/info.php?id="]') ||
                card.querySelector('a[href*="npc"] b') ||
                card.querySelector('b');
            const nick = nickEl ? nickEl.textContent.trim().replace(/\s*\[NPC\]/i, '') : 'Unknown';

            const tagEl = card.querySelector('span.battletags');
            const pos = tagEl ? tagEl.textContent.trim() : '';

            const cardText = card.textContent || '';
            const hpMatch = /HP:\s*(\d+)\/(\d+)/.exec(cardText);
            const curHp = hpMatch ? parseInt(hpMatch[1], 10) : 0;
            const maxHp = hpMatch ? parseInt(hpMatch[2], 10) : 1;
            const isAlive = curHp > 0;

            const distMatch = /Расстояние:\s*([^\s<]+)/.exec(cardText);
            const coord = distMatch ? parseCoordinate(distMatch[1]) : null;

            let grenadeId = '';
            let grenadeName = '';
            let grenadeRadius = 0;

            const itemLinks = card.querySelectorAll('a[href*="item.php?item_id="]');
            for (let i = 0; i < itemLinks.length; i++) {
                const m = itemLinks[i].href.match(/\?item_id=([^&$]+)/);
                if (!m) continue;
                const itemId = m[1].toLowerCase();
                if (BELT_GRENADE_DB[itemId]) {
                    grenadeId = itemId;
                    grenadeName = BELT_GRENADE_DB[itemId].name;
                    grenadeRadius = BELT_GRENADE_DB[itemId].radius;
                    break;
                }
            }

            return {
                cardEl: card,
                nick,
                pos,
                curHp,
                maxHp,
                isAlive,
                coord,
                grenadeId,
                grenadeName,
                grenadeRadius,
                isGrenadeSpent: usedGrenades.has(nick.toLowerCase())
            };
        };

        const collectContainers = () => {
            let leftContainer = document.getElementById('left_users_block0');
            let rightContainer = document.getElementById('right_users_block0');

            if (!leftContainer || !rightContainer) {
                const tds = Array.from(document.querySelectorAll('td.greenlightbg[valign="top"]'))
                    .filter((td) => td.querySelector('.customscroll'));
                if (tds.length >= 2) {
                    leftContainer = leftContainer || tds[0];
                    rightContainer = rightContainer || tds[tds.length - 1];
                } else {
                    const fallbackTds = Array.from(document.querySelectorAll('td'))
                        .filter((td) => td.querySelector('.customscroll') && !td.querySelector('table .customscroll'));
                    if (fallbackTds.length >= 2) {
                        leftContainer = leftContainer || fallbackTds[0];
                        rightContainer = rightContainer || fallbackTds[fallbackTds.length - 1];
                    }
                }
            }
            return { leftContainer, rightContainer };
        };

        const highlightSplash = (targetCoord, splashRadius, targetNick) => {
            for (let i = 0; i < activeHighlighted.length; i++) {
                activeHighlighted[i].classList.remove('gw-gh-epicenter', 'gw-gh-splash');
            }
            activeHighlighted = [];
            if (targetCoord === null || targetCoord === undefined) return;

            for (let i = 0; i < cachedAllPlayers.length; i++) {
                const p = cachedAllPlayers[i];
                if (p.coord === null || !p.cardEl) continue;
                const d = Math.abs(p.coord - targetCoord);
                if (p.coord === targetCoord && p.nick === targetNick) {
                    p.cardEl.classList.add('gw-gh-epicenter');
                    activeHighlighted.push(p.cardEl);
                } else if (d <= splashRadius) {
                    p.cardEl.classList.add('gw-gh-splash');
                    activeHighlighted.push(p.cardEl);
                }
            }
        };

        const computeBestThrow = (myTeam, oppTeam, myNick) => {
            const livingOpp = oppTeam.filter((p) => p.isAlive && p.coord !== null);
            const livingAllies = myTeam.filter((p) => p.isAlive && p.coord !== null);

            let thrower = null;
            if (myNick) {
                thrower = livingAllies.find((p) => p.nick.toLowerCase() === myNick.toLowerCase()) || null;
            }
            if (!thrower && livingAllies.length) {
                thrower = livingAllies.find((p) => p.grenadeId && !p.isGrenadeSpent) || livingAllies[0];
            }

            const detectedRadius = (thrower && thrower.grenadeId && typeof thrower.grenadeRadius === 'number') ? thrower.grenadeRadius : 2;
            const effectiveRadius = userRadius > 0 ? userRadius : detectedRadius;
            if (thrower && thrower.grenadeId) {
                ensureFreshGrenadeStats(thrower.grenadeId, () => render(true));
            }

            if (!livingOpp.length) {
                return { thrower, detectedRadius, effectiveRadius, hasTargets: false, reason: 'Нет живых врагов с координатами' };
            }
            if (!thrower || thrower.coord === null) {
                return { thrower, detectedRadius, effectiveRadius, hasTargets: false, reason: 'Не найдена координата бросающего' };
            }

            const reachable = livingOpp.filter((opp) => Math.abs(opp.coord - thrower.coord) <= userRange);
            if (!reachable.length) {
                let minDist = Infinity;
                livingOpp.forEach((opp) => {
                    const d = Math.abs(opp.coord - thrower.coord);
                    if (d < minDist) minDist = d;
                });
                return {
                    thrower,
                    detectedRadius,
                    effectiveRadius,
                    hasTargets: false,
                    reason: `Враги вне дальности броска (ближайший ${minDist} ш., R=${userRange} ш.)`
                };
            }

            const scored = reachable.map((target) => {
                const distToTarget = Math.abs(target.coord - thrower.coord);
                const splashHits = livingOpp.filter((opp) => Math.abs(opp.coord - target.coord) <= effectiveRadius);
                const allyHits = livingAllies.filter((ally) => Math.abs(ally.coord - target.coord) <= effectiveRadius);

                let woundedCount = 0;
                splashHits.forEach((opp) => {
                    if (opp.curHp / opp.maxHp <= 0.5) woundedCount++;
                });

                const allyPenalty = avoidAllies ? allyHits.length * 5000 : 0;
                const score = splashHits.length * 1000 + woundedCount * 100 - allyPenalty - distToTarget;

                return {
                    target,
                    distToTarget,
                    splashHits,
                    allyHits,
                    hitCount: splashHits.length,
                    allyCount: allyHits.length,
                    score
                };
            });

            scored.sort((a, b) => b.score - a.score);
            return {
                thrower,
                detectedRadius,
                effectiveRadius,
                hasTargets: true,
                bestTarget: scored[0],
                alternatives: scored.slice(1, 4)
            };
        };

        const render = (force = false) => {
            const usedGrenades = parseSpentGrenades();
            const { leftContainer, rightContainer } = collectContainers();

            const parseList = (cont) => cont
                ? Array.from(cont.querySelectorAll('.customscroll')).map((c) => parsePlayerCard(c, usedGrenades))
                : [];

            const leftPlayers = parseList(leftContainer);
            const rightPlayers = parseList(rightContainer);
            cachedAllPlayers = leftPlayers.concat(rightPlayers);

            const myNickEl =
                document.querySelector('.gw-header-col2 a[href*="/info.php?id="] b') ||
                document.querySelector('a[href*="/info.php?id="][style*="font-weight:bold"]') ||
                document.querySelector('nobr a[href*="/info.php?id="] b');
            const myNick = myNickEl ? myNickEl.textContent.trim() : '';

            let activeSide = mySide;
            if (myNick) {
                if (leftPlayers.some((p) => p.nick.toLowerCase() === myNick.toLowerCase())) activeSide = 'left';
                else if (rightPlayers.some((p) => p.nick.toLowerCase() === myNick.toLowerCase())) activeSide = 'right';
            }

            const sigParts = [
                isCollapsed ? '1' : '0',
                activeSide,
                userRadius,
                userRange,
                avoidAllies ? '1' : '0',
                usedGrenades.size,
                leftPlayers.map((p) => `${p.nick}:${p.coord}:${p.curHp}:${p.grenadeId}`).join(','),
                rightPlayers.map((p) => `${p.nick}:${p.coord}:${p.curHp}:${p.grenadeId}`).join(',')
            ];
            const signature = sigParts.join('|');
            if (!force && signature === lastRenderSignature) return;
            lastRenderSignature = signature;

            const myTeam = activeSide === 'left' ? leftPlayers : rightPlayers;
            const oppTeam = activeSide === 'left' ? rightPlayers : leftPlayers;
            const tactics = computeBestThrow(myTeam, oppTeam, myNick);

            const thrower = tactics.thrower;
            const grenLabel = thrower && thrower.grenadeName
                ? `${escapeHtml(thrower.grenadeName)} (Rad=${tactics.detectedRadius})`
                : `Не определена (по умолч. Rad=${tactics.detectedRadius})`;
            const spentBadge = thrower && thrower.isGrenadeSpent
                ? ` <span style="color:#dc2626;font-weight:bold;">[уже брошена]</span>`
                : '';

            let bodyResultHtml = '';
            if (tactics.hasTargets && tactics.bestTarget) {
                const best = tactics.bestTarget;
                const hitsHtml = best.splashHits.map((h) =>
                    `<span class="gw-gh-hit-pill" title="HP: ${h.curHp}/${h.maxHp}">[${escapeHtml(h.pos)}] ${escapeHtml(h.nick)} (${h.curHp} HP)</span>`
                ).join('');
                const allyHtml = best.allyCount > 0
                    ? `<div style="color:#b45309;font-size:10px;margin-top:3px;">⚠️ Заденет своих (${best.allyCount}): ${best.allyHits.map((a) => `[${escapeHtml(a.pos)}] ${escapeHtml(a.nick)}`).join(', ')}</div>`
                    : `<div style="color:#15803d;font-size:10px;margin-top:3px;">✅ Своих не задевает</div>`;
                const altHtml = tactics.alternatives.length
                    ? `<div style="margin-top:4px;font-size:10px;color:#64748b;">Альтернативы: ${tactics.alternatives.map((a) =>
                        `<span class="gw-gh-alt-pill" data-coord="${a.target.coord}" data-rad="${tactics.effectiveRadius}" data-nick="${escapeHtml(a.target.nick)}" data-chat="!* Кидаю грену (Rad=${tactics.effectiveRadius}) -> [${a.target.pos}] ${escapeHtml(a.target.nick)} (${a.hitCount} враг.)">[${escapeHtml(a.target.pos)}] ${escapeHtml(a.target.nick)} (${a.hitCount} ц.${a.allyCount ? ', ⚠️' + a.allyCount + ' св.' : ''})</span>`
                    ).join('')}</div>`
                    : '';

                bodyResultHtml = `
                    <div class="gw-gh-card">
                        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                            <span><b>Бросающий:</b> ${thrower ? `[${escapeHtml(thrower.pos)}] ${escapeHtml(thrower.nick)}` : '—'}${spentBadge}</span>
                            <button class="gw-gh-btn" id="gw-gh-send-best" data-chat="!* Кидаю грену (Rad=${tactics.effectiveRadius}) -> [${escapeHtml(best.target.pos)}] ${escapeHtml(best.target.nick)} (накроет ${best.hitCount} ц.)">📢 В чат</button>
                        </div>
                        <div class="gw-gh-target-box" id="gw-gh-best-box" data-coord="${best.target.coord}" data-rad="${tactics.effectiveRadius}" data-nick="${escapeHtml(best.target.nick)}" title="Наведите/кликните для подсветки эпицентра и сплеша">
                            <b>🎯 Лучшая цель:</b> <span style="color:#b91c1c;font-weight:bold;">[${escapeHtml(best.target.pos)}] ${escapeHtml(best.target.nick)}</span> (дист ${best.distToTarget} ш., Rad=${tactics.effectiveRadius})<br>
                            <b>🔥 Накрывает ${best.hitCount} врагов:</b> ${hitsHtml}
                            ${allyHtml}
                            ${altHtml}
                        </div>
                    </div>
                `;
            } else {
                bodyResultHtml = `
                    <div class="gw-gh-card" style="color:#b45309;">
                        ⚠️ ${escapeHtml(tactics.reason || 'Нет подходящих целей')}
                    </div>
                `;
            }

            const summaryText = tactics.hasTargets && tactics.bestTarget
                ? `🎯 [${escapeHtml(tactics.bestTarget.target.pos)}] ${escapeHtml(tactics.bestTarget.target.nick)} (${tactics.bestTarget.hitCount} ц., Rad=${tactics.effectiveRadius})`
                : escapeHtml(tactics.reason || '—');

            root.innerHTML = `
                <div class="gw-gh-bar">
                    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                        <b style="color:#14532d;">💣 GrenadeHelper</b>
                        <span><b>Граната:</b> ${grenLabel}</span>
                        <span style="color:#475569;">${summaryText}</span>
                    </div>
                    <div style="display:flex;align-items:center;gap:4px;">
                        <button class="gw-gh-btn" id="gw-gh-sync-btn" title="Пропарсить реальные радиусы всех гранат с /item.php">↻ ТТХ</button>
                        <button class="gw-gh-btn" id="gw-gh-side-btn" title="Переключить команду">${activeSide === 'left' ? '🔴 Левые' : '🔵 Правые'} ⇄</button>
                        <button class="gw-gh-btn" id="gw-gh-toggle-btn">${isCollapsed ? '▼ Развернуть' : '▲ Свернуть'}</button>
                    </div>
                </div>
                <div class="gw-gh-body ${isCollapsed ? 'collapsed' : ''}">
                    <div class="gw-gh-controls">
                        <span><b>Радиус (Rad):</b></span>
                        <button class="gw-gh-btn ${userRadius === 0 ? 'active' : ''}" data-gh-rad="0">Авто (${tactics.detectedRadius})</button>
                        ${[1, 2, 3, 4, 5].map((r) => `<button class="gw-gh-btn ${userRadius === r ? 'active' : ''}" data-gh-rad="${r}">${r}</button>`).join('')}
                        <span style="margin-left:6px;"><b>Дальность:</b></span>
                        ${[8, 10, 12, 14, 16, 20].map((d) => `<button class="gw-gh-btn ${userRange === d ? 'active' : ''}" data-gh-range="${d}">${d}</button>`).join('')}
                        <button class="gw-gh-btn ${userRange >= 999 ? 'active' : ''}" data-gh-range="999">Все</button>
                        <label style="margin-left:auto;cursor:pointer;display:inline-flex;align-items:center;gap:3px;">
                            <input type="checkbox" id="gw-gh-avoid-allies" ${avoidAllies ? 'checked' : ''}> Не задевать своих
                        </label>
                    </div>
                    ${bodyResultHtml}
                </div>
            `;

            document.getElementById('gw-gh-sync-btn')?.addEventListener('click', async (e) => {
                const btn = e.currentTarget;
                btn.disabled = true;
                const ids = Object.keys(BELT_GRENADE_DB);
                let ok = 0;
                for (let i = 0; i < ids.length; i += 4) {
                    btn.textContent = `↻ ${Math.min(i + 4, ids.length)}/${ids.length}`;
                    const batch = ids.slice(i, i + 4);
                    const res = await Promise.all(batch.map((id) => fetchItemRadius(id)));
                    ok += res.filter(Boolean).length;
                }
                btn.textContent = `✓ ${ok}/${ids.length}`;
                btn.disabled = false;
                render(true);
            });

            document.getElementById('gw-gh-toggle-btn')?.addEventListener('click', () => {
                isCollapsed = !isCollapsed;
                st.setItem('GW_GH_Collapsed', isCollapsed ? '1' : '0');
                render(true);
            });

            document.getElementById('gw-gh-side-btn')?.addEventListener('click', () => {
                mySide = activeSide === 'left' ? 'right' : 'left';
                st.setItem('GW_GH_Side', mySide);
                render(true);
            });

            root.querySelectorAll('[data-gh-rad]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    userRadius = parseInt(btn.getAttribute('data-gh-rad'), 10);
                    st.setItem('GW_GH_Radius', String(userRadius));
                    render(true);
                });
            });

            root.querySelectorAll('[data-gh-range]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    userRange = parseInt(btn.getAttribute('data-gh-range'), 10);
                    st.setItem('GW_GH_Range', String(userRange));
                    render(true);
                });
            });

            document.getElementById('gw-gh-avoid-allies')?.addEventListener('change', (e) => {
                avoidAllies = e.target.checked;
                st.setItem('GW_GH_AvoidAllies', avoidAllies ? '1' : '0');
                render(true);
            });

            document.getElementById('gw-gh-send-best')?.addEventListener('click', (e) => {
                e.stopPropagation();
                const txt = e.currentTarget.getAttribute('data-chat');
                if (txt) sendToChat(txt);
            });

            const bestBox = document.getElementById('gw-gh-best-box');
            if (bestBox) {
                const c = parseInt(bestBox.getAttribute('data-coord'), 10);
                const rad = parseInt(bestBox.getAttribute('data-rad'), 10);
                const n = bestBox.getAttribute('data-nick');
                bestBox.addEventListener('mouseenter', () => highlightSplash(c, rad, n));
                bestBox.addEventListener('mouseleave', () => highlightSplash(null));
                bestBox.addEventListener('click', () => highlightSplash(c, rad, n));
            }

            root.querySelectorAll('.gw-gh-alt-pill').forEach((pill) => {
                const c = parseInt(pill.getAttribute('data-coord'), 10);
                const rad = parseInt(pill.getAttribute('data-rad'), 10);
                const n = pill.getAttribute('data-nick');
                pill.addEventListener('mouseenter', (e) => {
                    e.stopPropagation();
                    highlightSplash(c, rad, n);
                });
                pill.addEventListener('mouseleave', () => highlightSplash(null));
                pill.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const txt = pill.getAttribute('data-chat');
                    if (txt) sendToChat(txt);
                });
            });
        };

        render(true);

        let renderTimer = null;
        const scheduleRender = () => {
            if (renderTimer) clearTimeout(renderTimer);
            renderTimer = setTimeout(() => {
                try {
                    render(false);
                } catch (e) {
                    console.error('[GWars GrenadeHelper]', e);
                }
            }, 450);
        };

        // Следим только за ключевыми изменениями (игнорируем тики таймеров и собственные правки)
        const observer = new MutationObserver((mutations) => {
            let needUpdate = false;
            for (let i = 0; i < mutations.length; i++) {
                const t = mutations[i].target;
                if (root.contains(t)) continue;
                if (t.id && /timer|clock|online/i.test(t.id)) continue;
                needUpdate = true;
                break;
            }
            if (needUpdate) scheduleRender();
        });
        observer.observe(document.body || document.documentElement, { childList: true, subtree: true });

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
