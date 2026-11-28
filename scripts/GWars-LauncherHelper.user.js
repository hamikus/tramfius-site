// ==UserScript==
// @name         GWars LauncherHelper (Залп гренов)
// @namespace    https://tramfius.ru/
// @version      1.1.0
// @description  Автономный оптимизированный помощник для выстрела из гранатомёта в бою GWars.io: автодетект гранатомётов (Mk6 Breacher, M32, GRG-72 и др.), учёт модов ([SBD], [BD], [BL], Большой взрыв), чекбокс «Не задевать своих», ручной/авто радиус сплеша, подсветка на поле.
// @author       ziller aka Хам_трамвайный
// @match        https://*.gwars.io/warlog.php*
// @match        https://*.gwars.io/b0/b.php*
// @match        http://*.gwars.io/warlog.php*
// @match        http://*.gwars.io/b0/b.php*
// @grant        none
// @run-at       document-end
// @updateURL    https://tramfius.ru/scripts/GWars-LauncherHelper.user.js
// @downloadURL  https://tramfius.ru/scripts/GWars-LauncherHelper.user.js
// ==/UserScript==

(function () {
    'use strict';

    if (window.__GWLauncherHelperLoaded) return;
    window.__GWLauncherHelperLoaded = true;

    const st = localStorage;

    const GRENADE_LAUNCHER_DB = {
        'breacher':  { name: 'Mk6 Breacher',  range: 34, radius: 4 },
        'grg72':     { name: 'GRG-72',        range: 29, radius: 4 },
        'm32':       { name: 'M32 MGL',       range: 28, radius: 4 },
        'mk47':      { name: 'Mk 47 Striker', range: 27, radius: 3 },
        'mm1':       { name: 'MM-1 40mm',     range: 24, radius: 4 },
        'rg6':       { name: 'РГ-6 Гном',     range: 24, radius: 2 },
        'm202':      { name: 'M202 FLASH',    range: 20, radius: 5 },
        'balkan':    { name: 'Балкан 40мм',   range: 20, radius: 2 },
        'gmg':       { name: 'HK GMG',        range: 17, radius: 2 },
        'ags30':     { name: 'АГС-30',        range: 16, radius: 1 },
        'rpgu':      { name: 'РПГ-У',         range: 14, radius: 3 },
        'milkor':    { name: 'Milkor MGL',    range: 12, radius: 2 },
        'paw20':     { name: 'PAW-20',        range: 12, radius: 2 },
        'ptrk':      { name: 'ПТРК Корнет',   range: 12, radius: 2 },
        'grg':       { name: 'GRG-48',        range: 10, radius: 1 },
        'grom2':     { name: 'РПГ-16 Гром',   range: 10, radius: 1 },
        'gm94':      { name: 'ГМ-94',         range: 8,  radius: 2 },
        'gl06':      { name: 'GL-06',         range: 8,  radius: 2 },
        'glauncher': { name: 'Гранатомёт',    range: 8,  radius: 1 },
        'rpg':       { name: 'РПГ',           range: 5,  radius: 1 },
        'rpg7':      { name: 'РПГ-7',         range: 32, radius: 2 }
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

    const parseLauncherDetails = (cardHtml, weaponId, weaponParams, weaponText) => {
        const cleanId = (weaponId || '').toLowerCase().replace(/[^a-z0-9_]/g, '');
        const textLow = (weaponText || '').toLowerCase();
        const rawLow = (cardHtml || '').toLowerCase();

        let key = GRENADE_LAUNCHER_DB[cleanId] ? cleanId : '';
        if (!key) {
            if (textLow.includes('breacher') || rawLow.includes('breacher')) key = 'breacher';
            else if (textLow.includes('grg-72') || textLow.includes('grg72')) key = 'grg72';
            else if (textLow.includes('m32')) key = 'm32';
            else if (textLow.includes('striker') || textLow.includes('mk47')) key = 'mk47';
            else if (textLow.includes('mm-1') || textLow.includes('mm1')) key = 'mm1';
            else if (textLow.includes('гном') || textLow.includes('rg6')) key = 'rg6';
            else if (textLow.includes('m202')) key = 'm202';
            else if (textLow.includes('балкан')) key = 'balkan';
            else if (textLow.includes('агс-30') || textLow.includes('ags30')) key = 'ags30';
            else if (textLow.includes('гранатом')) key = 'breacher';
        }
        if (!key) return null;

        const entry = GRENADE_LAUNCHER_DB[key];
        let range = entry.range;
        let radius = entry.radius;
        let modTag = '';

        const combo = `${weaponParams || ''} ${weaponText || ''}`;
        if (/\[SBD\]|sbd/i.test(combo)) { range += 2; modTag = '[SBD]'; }
        else if (/\[BD\]|bd/i.test(combo)) { range += 1; modTag = '[BD]'; }
        else if (/\[BL\]|bl/i.test(combo)) { range += 1; modTag = '[BL]'; }

        if (/большой взрыв/i.test(cardHtml || '')) {
            range += 1;
            radius += 1;
            modTag = (modTag ? modTag + '+' : '') + 'БВ';
        }

        return { weaponName: entry.name, range, radius, modTag };
    };

    const injectStyles = () => {
        if (document.getElementById('gw-lh-styles')) return;
        const style = document.createElement('style');
        style.id = 'gw-lh-styles';
        style.textContent = `
            #gw-lh-root {
                font-family: Tahoma, Arial, sans-serif;
                font-size: 11px;
                margin: 4px 0;
                border: 1px solid #d97706;
                border-radius: 5px;
                background: #fffbeb;
                box-shadow: 0 1px 3px rgba(0,0,0,0.08);
                overflow: hidden;
            }
            .gw-lh-bar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 4px 8px;
                background: #fef3c7;
                border-bottom: 1px solid #fde68a;
                gap: 6px;
                flex-wrap: wrap;
            }
            .gw-lh-body { padding: 6px 8px; }
            .gw-lh-body.collapsed { display: none; }
            .gw-lh-btn {
                border: 1px solid #94a3b8;
                background: #ffffff;
                color: #1e293b;
                border-radius: 3px;
                padding: 1px 6px;
                font-size: 11px;
                cursor: pointer;
                font-family: inherit;
            }
            .gw-lh-btn:hover { background: #f1f5f9; }
            .gw-lh-btn.active {
                background: #b45309;
                border-color: #92400e;
                color: #ffffff;
                font-weight: bold;
            }
            .gw-lh-btn.red {
                background: #dc2626;
                border-color: #b91c1c;
                color: #ffffff;
                font-weight: bold;
            }
            .gw-lh-card {
                background: #ffffff;
                border: 1px solid #cbd5e1;
                border-radius: 4px;
                padding: 5px 7px;
                margin-bottom: 4px;
            }
            .gw-lh-card:last-child { margin-bottom: 0; }
            .gw-lh-target-box {
                margin-top: 4px;
                padding: 4px 6px;
                background: #f8fafc;
                border: 1px solid #e2e8f0;
                border-radius: 4px;
                cursor: pointer;
            }
            .gw-lh-target-box:hover {
                border-color: #ef4444;
                background: #fff5f5;
            }
            .gw-lh-hit-pill {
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
            .gw-lh-alt-pill {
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
            .gw-lh-alt-pill:hover {
                background: #e2e8f0;
                border-color: #94a3b8;
            }
            .gw-lh-epicenter {
                outline: 2px solid #dc2626 !important;
                background-color: #fee2e2 !important;
            }
            .gw-lh-splash {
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

        let root = document.getElementById('gw-lh-root');
        if (!root) {
            root = document.createElement('div');
            root.id = 'gw-lh-root';
            const ghRoot = document.getElementById('gw-gh-root');
            const cbRoot = document.getElementById('coord-smart-root');
            if (ghRoot && ghRoot.parentNode) {
                ghRoot.parentNode.insertBefore(root, ghRoot.nextSibling);
            } else if (cbRoot && cbRoot.parentNode) {
                cbRoot.parentNode.insertBefore(root, cbRoot.nextSibling);
            } else if (chatForm && chatForm.parentNode) {
                chatForm.parentNode.insertBefore(root, chatForm);
            } else {
                const logEl = getChatLog();
                if (logEl && logEl.parentNode) logEl.parentNode.insertBefore(root, logEl);
                else document.body.insertBefore(root, document.body.firstChild);
            }
        }

        let isCollapsed = st.getItem('GW_LH_Collapsed') === '1';
        let mySide = st.getItem('GW_LH_Side') || 'left';
        let userRadius = parseInt(st.getItem('GW_LH_Radius') || '0', 10);
        let avoidAllies = st.getItem('GW_LH_AvoidAllies') !== '0';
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

        const parsePlayerCard = (card) => {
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

            let launcher = null;
            const itemLinks = card.querySelectorAll('a[href*="item.php?item_id="]');
            for (let i = 0; i < itemLinks.length; i++) {
                const link = itemLinks[i];
                const m = link.href.match(/\?item_id=([^&$]+)(.*)/);
                if (!m) continue;
                const itemId = m[1].toLowerCase();
                if (/helmet|vest|camo|boots|cloak|shield|chip|medic|tundra|barhan|coyote|armour/.test(itemId)) continue;
                const l = parseLauncherDetails(card.innerHTML, itemId, m[2] || '', link.textContent.trim() || link.getAttribute('title') || itemId);
                if (l) {
                    launcher = l;
                    break;
                }
            }

            return { cardEl: card, nick, pos, curHp, maxHp, isAlive, coord, launcher };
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
                activeHighlighted[i].classList.remove('gw-lh-epicenter', 'gw-lh-splash');
            }
            activeHighlighted = [];
            if (targetCoord === null || targetCoord === undefined) return;

            for (let i = 0; i < cachedAllPlayers.length; i++) {
                const p = cachedAllPlayers[i];
                if (p.coord === null || !p.cardEl) continue;
                const d = Math.abs(p.coord - targetCoord);
                if (p.coord === targetCoord && p.nick === targetNick) {
                    p.cardEl.classList.add('gw-lh-epicenter');
                    activeHighlighted.push(p.cardEl);
                } else if (d <= splashRadius) {
                    p.cardEl.classList.add('gw-lh-splash');
                    activeHighlighted.push(p.cardEl);
                }
            }
        };

        const computeVolley = (grenadiers, opponents, allies) => {
            const livingOpp = opponents.filter((p) => p.isAlive && p.coord !== null);
            const livingAllies = allies.filter((p) => p.isAlive && p.coord !== null);
            if (!grenadiers.length || !livingOpp.length) return { items: [], volleyText: '' };

            const items = grenadiers.map((g) => {
                const effRad = userRadius > 0 ? userRadius : g.launcher.radius;
                if (g.coord === null) {
                    return { g, effRad, hasTargets: false, reason: 'Нет координаты позиции' };
                }
                const reachable = livingOpp.filter((o) => Math.abs(o.coord - g.coord) <= g.launcher.range);
                if (!reachable.length) {
                    let minDist = Infinity;
                    livingOpp.forEach((o) => {
                        const d = Math.abs(o.coord - g.coord);
                        if (d < minDist) minDist = d;
                    });
                    return {
                        g,
                        effRad,
                        hasTargets: false,
                        reason: `Вне дальности (ближайший враг ${minDist} ш., R=${g.launcher.range} ш.)`
                    };
                }

                const scored = reachable.map((target) => {
                    const distToTarget = Math.abs(target.coord - g.coord);
                    const splashHits = livingOpp.filter((o) => Math.abs(o.coord - target.coord) <= effRad);
                    const allyHits = livingAllies.filter((a) => Math.abs(a.coord - target.coord) <= effRad);
                    let wounded = 0;
                    splashHits.forEach((o) => { if (o.curHp / o.maxHp <= 0.5) wounded++; });
                    const allyPenalty = avoidAllies ? allyHits.length * 5000 : 0;
                    const score = splashHits.length * 1000 + wounded * 100 - allyPenalty - distToTarget;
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
                return { g, effRad, hasTargets: true, best: scored[0], alternatives: scored.slice(1, 3) };
            });

            const readyParts = [];
            items.forEach((it) => {
                if (it.hasTargets && it.best) {
                    readyParts.push(`${it.g.nick} -> [${it.best.target.pos}] ${it.best.target.nick} (${it.best.hitCount} ц.)`);
                }
            });
            return {
                items,
                volleyText: readyParts.length ? `💥 ЗАЛП ГРЕНОВ: ${readyParts.join(' | ')}` : ''
            };
        };

        const render = (force = false) => {
            const { leftContainer, rightContainer } = collectContainers();
            const parseList = (cont) => cont
                ? Array.from(cont.querySelectorAll('.customscroll')).map((c) => parsePlayerCard(c))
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

            const sig = [
                isCollapsed ? '1' : '0',
                activeSide,
                userRadius,
                avoidAllies ? '1' : '0',
                leftPlayers.map((p) => `${p.nick}:${p.coord}:${p.curHp}:${p.launcher ? p.launcher.range : ''}`).join(','),
                rightPlayers.map((p) => `${p.nick}:${p.coord}:${p.curHp}:${p.launcher ? p.launcher.range : ''}`).join(',')
            ].join('|');
            if (!force && sig === lastRenderSignature) return;
            lastRenderSignature = sig;

            const myTeam = activeSide === 'left' ? leftPlayers : rightPlayers;
            const oppTeam = activeSide === 'left' ? rightPlayers : leftPlayers;
            const grenadiers = myTeam.filter((p) => p.isAlive && p.launcher);
            const tactics = computeVolley(grenadiers, oppTeam, myTeam);

            let bodyHtml = '';
            if (tactics.items.length) {
                bodyHtml = tactics.items.map((it) => {
                    const g = it.g;
                    const l = g.launcher;
                    const modBadge = l.modTag ? ` <b>${escapeHtml(l.modTag)}</b>` : '';
                    if (!it.hasTargets) {
                        return `
                            <div class="gw-lh-card">
                                <div style="display:flex;justify-content:space-between;align-items:center;">
                                    <span style="color:#15803d;font-weight:bold;">💥 [${escapeHtml(g.pos)}] ${escapeHtml(g.nick)}</span>
                                    <span>${escapeHtml(l.weaponName)} (R=<b>${l.range}</b>${modBadge}, Rad=<b>${it.effRad}</b>)</span>
                                </div>
                                <div style="color:#b45309;margin-top:2px;">⚠️ ${escapeHtml(it.reason)}</div>
                            </div>
                        `;
                    }
                    const best = it.best;
                    const hitsHtml = best.splashHits.map((h) =>
                        `<span class="gw-lh-hit-pill" title="HP: ${h.curHp}/${h.maxHp}">[${escapeHtml(h.pos)}] ${escapeHtml(h.nick)} (${h.curHp} HP)</span>`
                    ).join('');
                    const allyHtml = best.allyCount > 0
                        ? `<div style="color:#b45309;font-size:10px;margin-top:3px;">⚠️ Заденет своих (${best.allyCount}): ${best.allyHits.map((a) => `[${escapeHtml(a.pos)}] ${escapeHtml(a.nick)}`).join(', ')}</div>`
                        : `<div style="color:#15803d;font-size:10px;margin-top:3px;">✅ Своих не задевает</div>`;
                    const altHtml = it.alternatives.length
                        ? `<div style="font-size:10px;color:#64748b;margin-top:3px;">Альтернативы: ${it.alternatives.map((a) =>
                            `<span class="gw-lh-alt-pill" data-coord="${a.target.coord}" data-rad="${it.effRad}" data-nick="${escapeHtml(a.target.nick)}" data-chat="!* ${escapeHtml(g.nick)} -> [${a.target.pos}] ${escapeHtml(a.target.nick)} (${a.hitCount} ц.${a.allyCount ? ', своих ' + a.allyCount : ''})">[${escapeHtml(a.target.pos)}] ${escapeHtml(a.target.nick)} (${a.hitCount} ц.${a.allyCount ? ', ⚠️' + a.allyCount + ' св.' : ''})</span>`
                        ).join('')}</div>`
                        : '';
                    return `
                        <div class="gw-lh-card">
                            <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
                                <span><b style="color:#15803d;">💥 [${escapeHtml(g.pos)}] ${escapeHtml(g.nick)}</b> <span style="color:#64748b;">(${g.curHp}/${g.maxHp} HP)</span></span>
                                <span style="display:flex;align-items:center;gap:4px;">
                                    <span>${escapeHtml(l.weaponName)} (R=<b>${l.range}</b>${modBadge}, Rad=<b>${it.effRad}</b>)</span>
                                    <button class="gw-lh-btn gw-lh-send-one" data-chat="!* ${escapeHtml(g.nick)} -> [${escapeHtml(best.target.pos)}] ${escapeHtml(best.target.nick)} (накроет ${best.hitCount} ц.)">📢 В чат</button>
                                </span>
                            </div>
                            <div class="gw-lh-target-box" data-coord="${best.target.coord}" data-rad="${it.effRad}" data-nick="${escapeHtml(best.target.nick)}" title="Наведите/кликните для подсветки эпицентра и сплеша">
                                <b>🎯 Оптимальная цель:</b> <span style="color:#b91c1c;font-weight:bold;">[${escapeHtml(best.target.pos)}] ${escapeHtml(best.target.nick)}</span> (дист ${best.distToTarget} ш.)<br>
                                <b>🔥 Накрывает ${best.hitCount} врагов:</b> ${hitsHtml}
                                ${allyHtml}
                                ${altHtml}
                            </div>
                        </div>
                    `;
                }).join('');
            } else {
                bodyHtml = `<div class="gw-lh-card" style="color:#64748b;text-align:center;">В активной команде нет живых гранатомётчиков.</div>`;
            }

            root.innerHTML = `
                <div class="gw-lh-bar">
                    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                        <b style="color:#92400e;">🚀 Залп гренов (${grenadiers.length})</b>
                        ${tactics.volleyText ? `<button class="gw-lh-btn red" id="gw-lh-send-volley">🚀 Залп в чат</button>` : ''}
                    </div>
                    <div style="display:flex;align-items:center;gap:4px;">
                        <button class="gw-lh-btn" id="gw-lh-side-btn">${activeSide === 'left' ? '🔴 Левые' : '🔵 Правые'} ⇄</button>
                        <button class="gw-lh-btn" id="gw-lh-toggle-btn">${isCollapsed ? '▼ Развернуть' : '▲ Свернуть'}</button>
                    </div>
                </div>
                <div class="gw-lh-body ${isCollapsed ? 'collapsed' : ''}">
                    <div style="display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin-bottom:6px;">
                        <span><b>Радиус (Rad):</b></span>
                        <button class="gw-lh-btn ${userRadius === 0 ? 'active' : ''}" data-lh-rad="0">Авто</button>
                        ${[1, 2, 3, 4, 5].map((r) => `<button class="gw-lh-btn ${userRadius === r ? 'active' : ''}" data-lh-rad="${r}">${r}</button>`).join('')}
                        <label style="margin-left:auto;cursor:pointer;display:inline-flex;align-items:center;gap:3px;">
                            <input type="checkbox" id="gw-lh-avoid-allies" ${avoidAllies ? 'checked' : ''}> Не задевать своих
                        </label>
                    </div>
                    ${bodyHtml}
                </div>
            `;

            document.getElementById('gw-lh-toggle-btn')?.addEventListener('click', () => {
                isCollapsed = !isCollapsed;
                st.setItem('GW_LH_Collapsed', isCollapsed ? '1' : '0');
                render(true);
            });

            root.querySelectorAll('[data-lh-rad]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    userRadius = parseInt(btn.getAttribute('data-lh-rad'), 10);
                    st.setItem('GW_LH_Radius', String(userRadius));
                    render(true);
                });
            });

            document.getElementById('gw-lh-avoid-allies')?.addEventListener('change', (e) => {
                avoidAllies = e.target.checked;
                st.setItem('GW_LH_AvoidAllies', avoidAllies ? '1' : '0');
                render(true);
            });

            document.getElementById('gw-lh-side-btn')?.addEventListener('click', () => {
                mySide = activeSide === 'left' ? 'right' : 'left';
                st.setItem('GW_LH_Side', mySide);
                render(true);
            });

            document.getElementById('gw-lh-send-volley')?.addEventListener('click', () => {
                if (tactics.volleyText) sendToChat(tactics.volleyText);
            });

            root.querySelectorAll('.gw-lh-send-one').forEach((btn) => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const txt = btn.getAttribute('data-chat');
                    if (txt) sendToChat(txt);
                });
            });

            root.querySelectorAll('.gw-lh-target-box').forEach((box) => {
                const c = parseInt(box.getAttribute('data-coord'), 10);
                const rad = parseInt(box.getAttribute('data-rad'), 10);
                const n = box.getAttribute('data-nick');
                box.addEventListener('mouseenter', () => highlightSplash(c, rad, n));
                box.addEventListener('mouseleave', () => highlightSplash(null));
                box.addEventListener('click', () => highlightSplash(c, rad, n));
            });

            root.querySelectorAll('.gw-lh-alt-pill').forEach((pill) => {
                const c = parseInt(pill.getAttribute('data-coord'), 10);
                const rad = parseInt(pill.getAttribute('data-rad'), 10);
                const n = pill.getAttribute('data-nick');
                pill.addEventListener('mouseenter', (e) => { e.stopPropagation(); highlightSplash(c, rad, n); });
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
                try { render(false); } catch (e) { console.error('[GWars LauncherHelper]', e); }
            }, 450);
        };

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
