// ==UserScript==
// @name         GWars Achievement Filter
// @namespace    https://tramfius.ru/
// @version      1.3.0
// @description  Фильтр достижений на info.ach.php: скрытие полностью закрытых групп, чекбокс «Только незакрытые» и счётчик прогресса с последнего сброса
// @author       ziller aka Хам_трамвайный
// @match        https://*.gwars.io/info.ach.php*
// @match        http://*.gwars.io/info.ach.php*
// @grant        none
// @run-at       document-end
// @updateURL    https://tramfius.ru/scripts/GWars-AchFilter.user.js
// @downloadURL  https://tramfius.ru/scripts/GWars-AchFilter.user.js
// ==/UserScript==

(function () {
    'use strict';

    if (window.__GWAchFilterLoaded) return;
    window.__GWAchFilterLoaded = true;

    const LS_HIDE_GROUPS = 'GW_AchHideClosedGroups';
    const LS_ONLY_OPEN_ITEMS = 'GW_AchOnlyOpenItems';
    const profileId = new URLSearchParams(window.location.search).get('id') || 'self';
    const LS_SNAPSHOT = `GW_AchProgressSnapshot_${profileId}`;

    let hideClosedGroups = localStorage.getItem(LS_HIDE_GROUPS) !== '0';
    let onlyOpenItems = localStorage.getItem(LS_ONLY_OPEN_ITEMS) === '1';

    const formatNum = (n) => Number(n).toLocaleString('ru-RU');

    const formatDateShort = (ts) => {
        if (!ts) return '—';
        const d = new Date(ts);
        const pad = (x) => String(x).padStart(2, '0');
        return `${pad(d.getDate())}.${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    };

    const parseGroupStats = (text) => {
        const m = /\[(\d+)\/(\d+)\/(\d+)\]/.exec(text);
        if (!m) return null;
        const done = parseInt(m[1], 10);
        const inProgress = parseInt(m[2], 10);
        const total = parseInt(m[3], 10);
        const repMatch = /\[REP\][^\[]*\[(\d+)\]\s*\[\d+\/\d+\/\d+\]/i.exec(text);
        const repLevel = repMatch ? parseInt(repMatch[1], 10) : null;
        const groupKey = text
            .replace(/\[\d+\]\s*/g, '')
            .replace(/\[\d+\/\d+\/\d+\]/g, '')
            .replace(/\[\?\]/g, '')
            .replace(/\s+/g, ' ')
            .trim();
        return {
            groupKey,
            repLevel,
            done,
            inProgress,
            total,
            isFullyClosed: total > 0 && done >= total && inProgress === 0
        };
    };

    const parseItemProgress = (td) => {
        const clone = td.cloneNode(true);
        clone.querySelectorAll('.gw-ach-delta-badge').forEach((el) => el.remove());
        const txt = (clone.textContent || '').replace(/\s+/g, ' ').trim();
        const done = /100%\s*выполнено/i.test(txt);
        const title = txt.split('»')[0].trim();
        const pctMatch = /(\d+)%\s*выполнено/i.exec(txt);
        const pct = pctMatch ? parseInt(pctMatch[1], 10) : (done ? 100 : 0);
        const valMatch = /\(([\d\s,]+)\s+из\s+([\d\s,]+)\)/i.exec(txt);
        const toInt = (s) => parseInt(String(s).replace(/[\s,]/g, ''), 10);
        const cur = valMatch ? toInt(valMatch[1]) : null;
        const max = valMatch ? toInt(valMatch[2]) : null;
        return { title, done, pct, cur, max };
    };

    const isDirectGroupHeaderTr = (tr) => {
        return Array.from(tr.children).some(
            (el) => el.tagName === 'TD' && el.classList.contains('greenbg') && /\[\d+\/\d+\/\d+\]/.test(el.textContent || '')
        );
    };

    const getDirectItemTd = (tr) => {
        return Array.from(tr.children).find(
            (el) => el.tagName === 'TD' && el.classList.contains('simplewhitebg')
        ) || null;
    };

    const collectGroups = () => {
        const headerTds = Array.from(document.querySelectorAll('td.greenbg'));
        const groups = [];

        headerTds.forEach((td) => {
            const stats = parseGroupStats(td.textContent || '');
            if (!stats) return;
            const headerTr = td.closest('tr');
            if (!headerTr || !headerTr.parentNode) return;

            const itemRows = [];
            let cur = headerTr.nextElementSibling;
            while (cur) {
                if (isDirectGroupHeaderTr(cur)) break;
                const itemTd = getDirectItemTd(cur);
                if (itemTd) {
                    const parsed = parseItemProgress(itemTd);
                    itemRows.push({
                        tr: cur,
                        td: itemTd,
                        done: parsed.done,
                        itemKey: `${stats.groupKey}::${parsed.title}`,
                        progress: parsed
                    });
                } else {
                    itemRows.push({ tr: cur, td: null, done: null, itemKey: null, progress: null });
                }
                cur = cur.nextElementSibling;
            }

            groups.push({
                headerTd: td,
                headerTr,
                stats,
                itemRows
            });
        });

        return groups;
    };

    const buildSnapshot = (groups) => {
        const snap = {
            savedAt: Date.now(),
            groups: {},
            items: {}
        };
        groups.forEach((g) => {
            snap.groups[g.stats.groupKey] = {
                done: g.stats.done,
                inProgress: g.stats.inProgress,
                total: g.stats.total,
                repLevel: g.stats.repLevel
            };
            g.itemRows.forEach((row) => {
                if (!row.itemKey || !row.progress) return;
                snap.items[row.itemKey] = {
                    cur: row.progress.cur,
                    max: row.progress.max,
                    pct: row.progress.pct,
                    done: row.progress.done
                };
            });
        });
        return snap;
    };

    const loadSnapshot = () => {
        try {
            const raw = localStorage.getItem(LS_SNAPSHOT);
            return raw ? JSON.parse(raw) : null;
        } catch (e) {
            return null;
        }
    };

    const saveSnapshot = (groups) => {
        const snap = buildSnapshot(groups);
        localStorage.setItem(LS_SNAPSHOT, JSON.stringify(snap));
        return snap;
    };

    const clearDeltaBadges = () => {
        document.querySelectorAll('.gw-ach-delta-badge, .gw-ach-group-delta').forEach((el) => el.remove());
    };

    const renderProgress = (groups, snapshot) => {
        clearDeltaBadges();

        let totalClosedDelta = 0;
        let changedItems = 0;

        groups.forEach((g) => {
            const oldG = snapshot.groups && snapshot.groups[g.stats.groupKey];
            let repDelta = 0;
            let doneDelta = 0;

            if (oldG) {
                if (g.stats.repLevel !== null && oldG.repLevel !== null && oldG.repLevel !== undefined) {
                    repDelta = Math.max(0, g.stats.repLevel - oldG.repLevel);
                }
                if (repDelta > 0) {
                    doneDelta = repDelta * g.stats.total + (g.stats.done - oldG.done);
                } else {
                    doneDelta = g.stats.done - oldG.done;
                }
                if (doneDelta > 0) totalClosedDelta += doneDelta;

                if (repDelta > 0 || doneDelta > 0) {
                    const gBadge = document.createElement('span');
                    gBadge.className = 'gw-ach-group-delta';
                    gBadge.style.cssText = 'margin-left:6px;padding:1px 5px;background:#d4edda;color:#155724;border:1px solid #28a745;border-radius:3px;font-size:10px;font-weight:bold;';
                    const parts = [];
                    if (repDelta > 0) parts.push(`+${repDelta} круг`);
                    if (doneDelta > 0) parts.push(`+${doneDelta} вып.`);
                    gBadge.textContent = parts.join(' / ');
                    g.headerTd.appendChild(gBadge);
                }
            }

            g.itemRows.forEach((row) => {
                if (!row.td || !row.itemKey || !row.progress) return;
                const oldItem = snapshot.items && snapshot.items[row.itemKey];
                if (!oldItem) return;

                const cur = row.progress.cur;
                const oldCur = oldItem.cur;
                const pctDelta = row.progress.pct - oldItem.pct;
                const newlyDone = !oldItem.done && row.progress.done;

                let label = '';
                if (repDelta > 0 && cur !== null && oldCur !== null && cur < oldCur) {
                    label = `↻ новый круг (+${repDelta})`;
                    changedItems++;
                } else if (cur !== null && oldCur !== null && cur > oldCur) {
                    const diff = cur - oldCur;
                    label = `+${formatNum(diff)}`;
                    if (pctDelta > 0) label += ` (+${pctDelta}%)`;
                    if (newlyDone) label += ' ✓';
                    changedItems++;
                } else if (pctDelta > 0) {
                    label = `+${pctDelta}%${newlyDone ? ' ✓' : ''}`;
                    changedItems++;
                } else if (newlyDone) {
                    label = '✓ выполнено';
                    changedItems++;
                }

                if (label) {
                    const badge = document.createElement('span');
                    badge.className = 'gw-ach-delta-badge';
                    badge.style.cssText = 'margin-left:6px;padding:1px 5px;background:#e6f9e6;color:#0b6623;border:1px solid #4caf50;border-radius:3px;font-size:11px;font-weight:bold;white-space:nowrap;';
                    badge.textContent = label;
                    row.td.appendChild(badge);
                }
            });
        });

        const progressEl = document.getElementById('gw-ach-progress-stat');
        if (progressEl) {
            const since = formatDateShort(snapshot.savedAt);
            if (totalClosedDelta === 0 && changedItems === 0) {
                progressEl.textContent = `с ${since}: 0 изм.`;
                progressEl.style.color = '#555';
            } else {
                const parts = [];
                if (totalClosedDelta > 0) parts.push(`+${totalClosedDelta} вып.`);
                if (changedItems > 0) parts.push(`сдвиг: ${changedItems}`);
                progressEl.textContent = `с ${since}: ${parts.join(', ')}`;
                progressEl.style.color = '#0b6623';
            }
        }
    };

    const applyFilter = (groups) => {
        let hiddenGroups = 0;
        let hiddenItems = 0;
        let openItems = 0;

        groups.forEach((g) => {
            const hideWholeGroup = hideClosedGroups && g.stats.isFullyClosed;
            if (hideWholeGroup) hiddenGroups++;

            g.headerTr.style.display = hideWholeGroup ? 'none' : '';

            g.itemRows.forEach((row) => {
                if (hideWholeGroup) {
                    row.tr.style.display = 'none';
                    return;
                }
                if (onlyOpenItems && row.done === true) {
                    row.tr.style.display = 'none';
                    hiddenItems++;
                } else {
                    row.tr.style.display = '';
                    if (row.done === false) openItems++;
                }
            });
        });

        const statEl = document.getElementById('gw-ach-stat');
        if (statEl) {
            statEl.textContent = `Скрыто групп: ${hiddenGroups}/${groups.length} | Скрыто 100% пунктов: ${hiddenItems} | Незакрытых: ${openItems}`;
        }
    };

    const mountBar = (groups) => {
        const firstHeader = groups[0] && groups[0].headerTr;
        const mainTable = firstHeader ? firstHeader.closest('table') : null;
        if (!mainTable || document.getElementById('gw-ach-filter-bar')) return;

        const bar = document.createElement('div');
        bar.id = 'gw-ach-filter-bar';
        bar.style.cssText = [
            'margin: 8px 0',
            'padding: 6px 10px',
            'background: #f0fff0',
            'border: 1px solid #336633',
            'border-radius: 4px',
            'font-family: Tahoma, Arial, sans-serif',
            'font-size: 12px',
            'display: flex',
            'flex-wrap: wrap',
            'align-items: center',
            'gap: 12px'
        ].join(';');

        bar.innerHTML = `
            <b style="color:#003300;">🏆 Фильтр достижений:</b>
            <label style="cursor:pointer;display:inline-flex;align-items:center;gap:4px;">
                <input type="checkbox" id="gw-ach-hide-groups" ${hideClosedGroups ? 'checked' : ''}>
                Скрывать полностью закрытые группы
            </label>
            <label style="cursor:pointer;display:inline-flex;align-items:center;gap:4px;font-weight:bold;color:#003300;">
                <input type="checkbox" id="gw-ach-only-open" ${onlyOpenItems ? 'checked' : ''}>
                Только незакрытые (скрыть 100%)
            </label>
            <span style="display:inline-flex;align-items:center;gap:6px;padding:2px 8px;background:#e8f5e9;border:1px solid #81c784;border-radius:4px;">
                <b>Прогресс</b>
                <span id="gw-ach-progress-stat" style="font-weight:bold;"></span>
                <button type="button" id="gw-ach-reset-progress" title="Сбросить точку отсчёта прогресса на текущее состояние" style="cursor:pointer;padding:1px 7px;font-size:11px;background:#fff;border:1px solid #336633;border-radius:3px;color:#003300;">↺ Сбросить</button>
            </span>
            <span id="gw-ach-stat" style="margin-left:auto;color:#336633;font-size:11px;"></span>
        `;

        mainTable.parentNode.insertBefore(bar, mainTable);

        document.getElementById('gw-ach-hide-groups').addEventListener('change', (e) => {
            hideClosedGroups = e.target.checked;
            localStorage.setItem(LS_HIDE_GROUPS, hideClosedGroups ? '1' : '0');
            applyFilter(groups);
        });

        document.getElementById('gw-ach-only-open').addEventListener('change', (e) => {
            onlyOpenItems = e.target.checked;
            localStorage.setItem(LS_ONLY_OPEN_ITEMS, onlyOpenItems ? '1' : '0');
            applyFilter(groups);
        });

        const resetBtn = document.getElementById('gw-ach-reset-progress');
        resetBtn.addEventListener('click', () => {
            const snap = saveSnapshot(groups);
            renderProgress(groups, snap);
            const prev = resetBtn.textContent;
            resetBtn.textContent = '✓ Сброшено';
            resetBtn.disabled = true;
            setTimeout(() => {
                resetBtn.textContent = prev;
                resetBtn.disabled = false;
            }, 1200);
        });
    };

    const groups = collectGroups();
    if (groups.length) {
        let snapshot = loadSnapshot();
        if (!snapshot) {
            snapshot = saveSnapshot(groups);
        }
        mountBar(groups);
        applyFilter(groups);
        renderProgress(groups, snapshot);
    }
})();
