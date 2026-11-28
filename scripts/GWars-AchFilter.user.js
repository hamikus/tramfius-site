// ==UserScript==
// @name         GWars Achievement Filter
// @namespace    https://tramfius.ru/
// @version      1.2.0
// @description  Фильтр достижений на info.ach.php: скрытие полностью закрытых групп и чекбокс «Только незакрытые» (скрывает 100% пункты внутри незакрытых достижений)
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

    let hideClosedGroups = localStorage.getItem(LS_HIDE_GROUPS) !== '0';
    let onlyOpenItems = localStorage.getItem(LS_ONLY_OPEN_ITEMS) === '1';

    const parseGroupStats = (text) => {
        const m = /\[(\d+)\/(\d+)\/(\d+)\]/.exec(text);
        if (!m) return null;
        const done = parseInt(m[1], 10);
        const inProgress = parseInt(m[2], 10);
        const total = parseInt(m[3], 10);
        return { done, inProgress, total, isFullyClosed: total > 0 && done >= total && inProgress === 0 };
    };

    const isItemDone = (td) => {
        const txt = td.textContent || '';
        return /100%\s*выполнено/i.test(txt);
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
                    itemRows.push({
                        tr: cur,
                        done: isItemDone(itemTd)
                    });
                } else {
                    itemRows.push({ tr: cur, done: null });
                }
                cur = cur.nextElementSibling;
            }

            groups.push({
                headerTr,
                stats,
                itemRows
            });
        });

        return groups;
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
    };

    const groups = collectGroups();
    if (groups.length) {
        mountBar(groups);
        applyFilter(groups);
    }
})();
