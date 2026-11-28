// ==UserScript==
// @name         GWars RealtyAnalyzer (Safe Passive HUD)
// @namespace    https://tramfius.ru/
// @version      1.2.0
// @description  Безопасный пассивный анализатор недвижимости GWars.io: фильтры по типам объектов и острову на fid=34/54, расчёт цены за 1 клетку, сравнение с госценой и рынком для домов/складов, ручная проверка закрытых тем и ROI на объекте.
// @author       ziller aka Хам_трамвайный
// @match        https://*.gwars.io/threads.php?fid=34*
// @match        https://*.gwars.io/threads.php?fid=54*
// @match        https://*.gwars.io/object.php*
// @grant        none
// @run-at       document-end
// @updateURL    https://tramfius.ru/scripts/GWars-RealtyAnalyzer.user.js
// @downloadURL  https://tramfius.ru/scripts/GWars-RealtyAnalyzer.user.js
// ==/UserScript==

(function () {
    'use strict';

    const STORAGE_KEY = 'gw_realty_analyzer_cfg_v1';

    const loadCfg = () => {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) return Object.assign({
                onlyG: false,
                actionFilter: 'all', // 'all' | 'offer' | 'demand'
                typeFilter: 'all',   // 'all' | 'plant' | 'zavod' | 'lab' | 'mine' | 'house' | 'shop'
            }, JSON.parse(raw));
        } catch (e) {}
        return { onlyG: false, actionFilter: 'all', typeFilter: 'all' };
    };

    const saveCfg = (cfg) => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
        } catch (e) {}
    };

    const fmt = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

    // 1. Калькулятор окупаемости (ROI) на странице объекта /object.php с автопарсингом
    if (location.pathname.includes('/object.php')) {
        const bodyTxt = document.body.innerText.replace(/\s+/g, ' ');
        const slotsM = bodyTxt.match(/(\d+)\s+рабочих\s+мест/i);
        const costM = bodyTxt.match(/Себестоимость\s*\$([\d.,]+)/i);
        const workHoursM = bodyTxt.match(/Рабочие\s+часы\s+(\d+)/i);
        const prodM = bodyTxt.match(/Производимые\s+ресурсы[\s\S]{0,120}?(\d+)\s+\d+\s+[\d.]+\s+\$([\d.,]+)/i);
        const soldPrices = Array.from(bodyTxt.matchAll(/ед\.\s*по\s*\$([\d.,]+)/gi)).map((m) => parseFloat(m[1].replace(',', '.')));

        let autoPerHour = 15000;
        let autoHint = '';
        if (slotsM && costM && prodM) {
            const slots = parseInt(slotsM[1], 10);
            const cost = parseFloat(costM[1].replace(',', '.'));
            const prodPerBatch = parseFloat(prodM[1]);
            const tablePrice = parseFloat(prodM[2].replace(',', '.'));
            const hoursBatch = workHoursM ? parseInt(workHoursM[1], 10) : 10;
            const perWorkerPerHour = hoursBatch > 0 ? prodPerBatch / hoursBatch : prodPerBatch / 10;
            const sellPrice = soldPrices.length
                ? soldPrices.reduce((a, b) => a + b, 0) / soldPrices.length
                : tablePrice;
            const margin = sellPrice - cost;
            autoPerHour = Math.round(margin * perWorkerPerHour * slots);
            autoHint = `Авто (${slots} раб., сбыт $${sellPrice.toFixed(1)} − себест. $${cost})`;
        }

        const box = document.createElement('div');
        box.style.cssText = 'margin:8px auto;padding:10px 14px;background:#0f172a;color:#e2e8f0;border-radius:8px;font:12px/1.5 Arial,sans-serif;max-width:960px;border:1px solid #334155;display:flex;flex-wrap:wrap;gap:12px;align-items:center;';
        box.innerHTML = `
            <span style="font-weight:bold;color:#38bdf8;">ROI Недвижимости</span>
            <label>Цена (кк Гб): <input id="gwra-price" type="number" step="0.1" value="15" style="width:64px;padding:2px 5px;border-radius:4px;border:1px solid #475569;background:#1e293b;color:#fff;"></label>
            <label>Доход / час (Гб): <input id="gwra-hour" type="number" step="100" value="${autoPerHour}" style="width:76px;padding:2px 5px;border-radius:4px;border:1px solid #475569;background:#1e293b;color:#fff;"></label>
            <span id="gwra-out" style="color:#cbd5e1;"></span>
            ${autoHint ? `<span style="font-size:11px;color:#94a3b8;width:100%;">${autoHint}</span>` : ''}
        `;

        const calc = () => {
            const priceKk = parseFloat(box.querySelector('#gwra-price').value) || 0;
            const perHour = parseFloat(box.querySelector('#gwra-hour').value) || 0;
            const out = box.querySelector('#gwra-out');
            if (priceKk <= 0) {
                out.innerHTML = 'Введите цену в кк Гб';
                return;
            }
            if (perHour <= 0) {
                out.innerHTML = '<b style="color:#f87171">Убыточный / нулевой доход в час</b>';
                return;
            }
            const priceGb = priceKk * 1000000;
            const perDay = perHour * 24;
            const perMonth = perDay * 30;
            const paybackDays = Math.round(priceGb / perDay);
            const apr = ((perDay * 365) / priceGb) * 100;
            out.innerHTML = `В день: <b>${fmt(perDay)}</b> | В мес: <b>${fmt(perMonth)}</b> | Окупаемость: <b style="color:#4ade80">${paybackDays} дн.</b> | Годовых: <b style="color:#facc15">${apr.toFixed(1)}%</b>`;
        };

        const anchor = document.querySelector('table');
        if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(box, anchor);
        else document.body.prepend(box);

        box.querySelector('#gwra-price').oninput = calc;
        box.querySelector('#gwra-hour').oninput = calc;
        calc();
        return;
    }

    // 2. Анализ форумов недвижимости (fid=34 покупка/продажа, fid=54 аренда)
    if (location.pathname.includes('/threads.php')) {
        const isRentForum = location.search.includes('fid=54');
        const fid = isRentForum ? '54' : '34';
        let cfg = loadCfg();
        const closedCache = new Map();

        const panel = document.createElement('div');
        panel.style.cssText = 'margin:8px auto;padding:10px 14px;background:#0f172a;color:#e2e8f0;border-radius:8px;font:12px/1.5 Arial,sans-serif;max-width:1120px;border:1px solid #334155;display:flex;flex-direction:column;gap:8px;';

        const detectType = (t) => {
            if (/плант/i.test(t)) return 'plant';
            if (/завод|фабрик/i.test(t)) return 'zavod';
            if (/лаб/i.test(t)) return 'lab';
            if (/шахт|рудник|скваж|уран|нефт/i.test(t)) return 'mine';
            if (/дом|склад|порт|припорт/i.test(t)) return 'house';
            if (/магаз|бар|эс|электр/i.test(t)) return 'shop';
            return 'other';
        };

        const parsePriceGb = (t) => {
            const mKk = t.match(/([\d]+[.,]?\d*)\s*(?:кк|kk|млн)/i);
            if (mKk) return parseFloat(mKk[1].replace(',', '.')) * 1000000;
            const mK = t.match(/(\d+(?:[.,]\d+)?)\s*(?:к|k)(?:\b|\s|$)/i);
            if (mK) return parseFloat(mK[1].replace(',', '.')) * 1000;
            return null;
        };

        const renderPanel = () => {
            panel.innerHTML = `
                <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:space-between;">
                    <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
                        <span style="font-weight:bold;color:#38bdf8;">GW RealtyAnalyzer (${isRentForum ? 'Аренда 54' : 'Торговля 34'})</span>
                        <select id="gwra-act" style="padding:2px 6px;border-radius:4px;border:1px solid #475569;background:#1e293b;color:#fff;">
                            <option value="all" ${cfg.actionFilter === 'all' ? 'selected' : ''}>Все объявления</option>
                            <option value="offer" ${cfg.actionFilter === 'offer' ? 'selected' : ''}>${isRentForum ? 'Только СДАМ' : 'Только ПРОДАМ'}</option>
                            <option value="demand" ${cfg.actionFilter === 'demand' ? 'selected' : ''}>${isRentForum ? 'Только АРЕНДУЮ' : 'Только КУПЛЮ'}</option>
                        </select>
                        <select id="gwra-type" style="padding:2px 6px;border-radius:4px;border:1px solid #475569;background:#1e293b;color:#fff;">
                            <option value="all" ${cfg.typeFilter === 'all' ? 'selected' : ''}>Любая недвижимость</option>
                            <option value="plant" ${cfg.typeFilter === 'plant' ? 'selected' : ''}>Плантации</option>
                            <option value="zavod" ${cfg.typeFilter === 'zavod' ? 'selected' : ''}>Заводы</option>
                            <option value="lab" ${cfg.typeFilter === 'lab' ? 'selected' : ''}>Лаборатории</option>
                            <option value="mine" ${cfg.typeFilter === 'mine' ? 'selected' : ''}>Шахты / Рудники</option>
                            <option value="house" ${cfg.typeFilter === 'house' ? 'selected' : ''}>Дома / Склады / Порты</option>
                            <option value="shop" ${cfg.typeFilter === 'shop' ? 'selected' : ''}>Магазины / Бары / ЭС</option>
                        </select>
                        <label style="cursor:pointer;"><input id="gwra-g" type="checkbox" ${cfg.onlyG ? 'checked' : ''}> Только [G]</label>
                    </div>
                    <div style="display:flex;gap:8px;align-items:center;">
                        <button id="gwra-check" type="button" style="padding:3px 8px;border-radius:4px;border:none;background:#0284c7;color:#fff;cursor:pointer;font-size:11px;">🔄 Проверить открытые</button>
                    </div>
                </div>
                <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;font-size:11px;color:#94a3b8;border-top:1px solid #1e293b;padding-top:6px;">
                    <span>Разделы:</span>
                    <a href="/threads.php?fid=34" style="color:${fid === '34' ? '#38bdf8' : '#cbd5e1'};text-decoration:none;">Недвижимость (34)</a>
                    <a href="/threads.php?fid=54" style="color:${fid === '54' ? '#38bdf8' : '#cbd5e1'};text-decoration:none;">Аренда недвиги (54)</a>
                    <a href="/threads.php?fid=35" style="color:#cbd5e1;text-decoration:none;">High-Tech (35)</a>
                    <a href="/threads.php?fid=48" style="color:#cbd5e1;text-decoration:none;">Эконом/Outland (48)</a>
                    <span style="margin-left:auto;color:#cbd5e1;">Дом/Склад: Гос <b>~10кк</b> | [Z] <b>5–6.5кк</b> | [G] <b>12кк</b> (припорт <b>15кк</b>)</span>
                </div>
            `;

            panel.querySelector('#gwra-act').onchange = (e) => { cfg.actionFilter = e.target.value; saveCfg(cfg); processRows(); };
            panel.querySelector('#gwra-type').onchange = (e) => { cfg.typeFilter = e.target.value; saveCfg(cfg); processRows(); };
            panel.querySelector('#gwra-g').onchange = (e) => { cfg.onlyG = e.target.checked; saveCfg(cfg); processRows(); };
            panel.querySelector('#gwra-check').onclick = checkOpenTopics;
        };

        const firstTable = document.querySelector(`a[href*="messages.php?fid=${fid}&tid="]`)?.closest('table');
        if (firstTable && firstTable.parentNode) firstTable.parentNode.insertBefore(panel, firstTable);
        else document.body.prepend(panel);

        const processRows = () => {
            const links = Array.from(document.querySelectorAll(`a[href*="messages.php?fid=${fid}&tid="]`));
            const seen = new Set();

            for (const a of links) {
                const href = a.getAttribute('href');
                if (href.includes('page_id=last')) continue;
                const m = href.match(/tid=(\d+)/);
                if (!m || seen.has(m[1])) continue;
                const tid = m[1];
                seen.add(tid);

                const title = a.innerText.trim();
                if (title.startsWith('@')) continue;

                const tr = a.closest('tr');
                if (!tr) continue;
                tr.dataset.gwraTid = tid;

                tr.querySelectorAll('.gwra-badge').forEach((el) => el.remove());

                const t = title.toLowerCase();
                const isG = /\[[^\]]*(g|all)[^\]]*\]/i.test(title);
                const isOffer = isRentForum
                    ? (t.includes('сдам') || t.includes('сдаю') || t.includes('сдаёт'))
                    : (t.includes('прод') && !t.includes('купл'));
                const isDemand = isRentForum
                    ? (t.includes('возьму') || t.includes('арендую') || t.includes('сниму'))
                    : t.includes('купл');

                const objType = detectType(t);
                const cellsM = t.match(/(\d+)\s*(?:кл|клет)/i);
                const cells = cellsM ? parseInt(cellsM[1], 10) : null;
                const priceGb = parsePriceGb(t);

                let badges = '';
                if (isOffer) {
                    tr.style.backgroundColor = '#dcfce7';
                    badges += `<span class="gwra-badge" style="margin-left:6px;padding:1px 6px;border-radius:4px;background:#16a34a;color:#fff;font-size:11px;font-weight:bold;">${isRentForum ? 'СДАМ' : 'ПРОДАЖА'}</span>`;
                } else if (isDemand) {
                    tr.style.backgroundColor = '';
                    badges += `<span class="gwra-badge" style="margin-left:6px;padding:1px 6px;border-radius:4px;background:#475569;color:#fff;font-size:11px;">${isRentForum ? 'АРЕНДУЮ' : 'СПРОС'}</span>`;
                } else {
                    tr.style.backgroundColor = '';
                }

                if (priceGb && cells && cells > 0) {
                    const perCell = priceGb / cells;
                    const label = perCell >= 1000000
                        ? `${(perCell / 1000000).toFixed(2)}кк/кл`
                        : `${Math.round(perCell / 1000)}к/кл`;
                    badges += `<span class="gwra-badge" style="margin-left:4px;padding:1px 6px;border-radius:4px;background:#0284c7;color:#fff;font-size:11px;">${label}</span>`;
                } else if (!isRentForum && isOffer && objType === 'house' && priceGb) {
                    const isZ = /\[[^\]]*z[^\]]*\]/i.test(title) && !isG;
                    const priceKk = priceGb / 1000000;
                    if (isZ && priceKk <= 6.5) {
                        badges += `<span class="gwra-badge" style="margin-left:4px;padding:1px 6px;border-radius:4px;background:#15803d;color:#fff;font-size:11px;">ниже госа 10кк</span>`;
                    } else if (isG && priceKk <= 12) {
                        badges += `<span class="gwra-badge" style="margin-left:4px;padding:1px 6px;border-radius:4px;background:#15803d;color:#fff;font-size:11px;">низ рынка [G]</span>`;
                    } else if (isG && priceKk <= 15) {
                        badges += `<span class="gwra-badge" style="margin-left:4px;padding:1px 6px;border-radius:4px;background:#0284c7;color:#fff;font-size:11px;">норма/припорт [G]</span>`;
                    } else if (priceKk > 15) {
                        badges += `<span class="gwra-badge" style="margin-left:4px;padding:1px 6px;border-radius:4px;background:#b45309;color:#fff;font-size:11px;">выше 15кк</span>`;
                    }
                }

                if (closedCache.get(tid) === true) {
                    tr.style.opacity = '0.45';
                    badges += `<span class="gwra-badge" style="margin-left:4px;padding:1px 5px;border-radius:4px;background:#64748b;color:#fff;font-size:10px;">ЗАКРЫТО</span>`;
                } else {
                    tr.style.opacity = '';
                }

                if (badges) a.insertAdjacentHTML('afterend', badges);

                let visible = true;
                if (cfg.onlyG && !isG) visible = false;
                if (cfg.actionFilter === 'offer' && !isOffer) visible = false;
                if (cfg.actionFilter === 'demand' && !isDemand) visible = false;
                if (cfg.typeFilter !== 'all' && objType !== cfg.typeFilter) visible = false;
                tr.style.display = visible ? '' : 'none';
            }
        };

        const checkOpenTopics = async () => {
            const btn = panel.querySelector('#gwra-check');
            const rows = Array.from(document.querySelectorAll('tr[data-gwra-tid]'))
                .filter((tr) => tr.style.display !== 'none')
                .slice(0, 12);
            if (!rows.length) return;
            btn.disabled = true;
            const decoder = new TextDecoder('windows-1251');
            for (let i = 0; i < rows.length; i++) {
                const tid = rows[i].dataset.gwraTid;
                btn.textContent = `⏳ ${i + 1}/${rows.length}`;
                try {
                    const r = await fetch(`/messages.php?fid=${fid}&tid=${tid}`);
                    const buf = await r.arrayBuffer();
                    const html = decoder.decode(buf);
                    const isClosed = /тема закрыта|топик закрыт|тема удалена/i.test(html) ||
                                     />[^<]*(?:продано|сдано|не актуально|неактуально|топ в топку)\s*</i.test(html);
                    closedCache.set(tid, isClosed);
                } catch (e) {}
                if (i < rows.length - 1) await sleep(1100);
            }
            btn.disabled = false;
            btn.textContent = '🔄 Проверить открытые';
            processRows();
        };

        renderPanel();
        processRows();
    }
})();
