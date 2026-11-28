// ==UserScript==
// @name         GWars TradeHelper (Safe Passive HUD)
// @namespace    https://tramfius.ru/
// @version      1.4.2
// @description  Помощник для торговли EUN в GWars.io: автопарсинг цены 1 EUN с доски (/market.php?stage=21) для обновления шмоток и переплавки EUN со счёта в Гб, калькулятор доплаты при обновлении арта, курс госбанка и бонус с /me.php, подсветка лотов и шаблоны ЛС.
// @author       ziller aka Хам_трамвайный
// @match        https://*.gwars.io/threads.php?fid=35*
// @match        https://*.gwars.io/bank/cash-change.php*
// @match        https://*.gwars.io/market.php*
// @match        https://*.gwars.io/sms-chat.php*
// @match        https://*.gwars.io/me.php*
// @grant        none
// @run-at       document-end
// @updateURL    https://tramfius.ru/scripts/GWars-TradeHelper.user.js
// @downloadURL  https://tramfius.ru/scripts/GWars-TradeHelper.user.js
// ==/UserScript==

(function () {
    'use strict';

    const STORAGE_KEY = 'gw_trade_helper_cfg_v1';
    const BANK_TTL_MS = 10 * 60 * 1000; // 10 минут мягкий кэш

    const loadCfg = () => {
        const defaults = {
            cfgVer: 3,
            bankRate: 165200,
            prevBankRate: 165200,
            bonusPct: 10,
            bonusUntil: 0,
            bufferGb: 1000,
            marketSchetRate: 182000,
            mode: 'bonus', // 'bonus' | 'spread'
            onlyG: false,
            onlySellSchet: false,
            onlyProfit: false,
            bankUpdatedAt: 0,
            bonusUpdatedAt: 0,
            eunBalance: 0,
            targetMeltRate: 170000,
            reserveEun: 0,
            autoMeltMonitor: false,
            autoMeltSubmit: false,
            rateHistory: [],
            boardMinEunRate: 180000,
            boardTop3AvgRate: 180000,
            boardTopLots: [],
            boardUpdatedAt: 0,
            meltOldEun: 60,
            meltNewEun: 65,
        };
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = Object.assign(defaults, JSON.parse(raw));
                if (parsed.cfgVer !== 3) {
                    parsed.cfgVer = 3;
                    parsed.bankUpdatedAt = 0;
                    parsed.bonusUpdatedAt = 0;
                }
                return parsed;
            }
        } catch (e) {}
        return defaults;
    };

    const saveCfg = (cfg) => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
        } catch (e) {}
    };

    const fmt = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const escapeHtml = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    const parseBankRate = (txt) => {
        const m = txt.match(/Курс обмена[^0-9]{0,30}1\s*[:=]\s*([\d,]+)/i) || txt.match(/\b1\s*[:=]\s*(\d{3},\d{3})\b/);
        if (!m) return null;
        const rate = parseInt(m[1].replace(/,/g, ''), 10);
        return rate > 100000 ? rate : null;
    };

    const parseBonusPct = (txt) => {
        const mMe = txt.match(/[\d.]+\s*EUN\s*\+{1,2}\s*(\d+(?:\.\d+)?)\s*%/i);
        if (mMe) {
            const pct = parseFloat(mMe[1]);
            return Number.isFinite(pct) && pct >= 0 && pct <= 100 ? pct : null;
        }
        const mGen = txt.match(/(?:бонус[^.\n]{0,50}?\+(\d+(?:\.\d+)?)\s*%|\+(\d+(?:\.\d+)?)\s*%[^.\n]{0,50}?(?:пополн|eun|уен))/i);
        if (mGen) {
            const pct = parseFloat(mGen[1] || mGen[2]);
            return Number.isFinite(pct) && pct >= 0 && pct <= 100 ? pct : null;
        }
        if (/[\d.]+\s*EUN/i.test(txt) && /Навигатор/i.test(txt)) {
            return 0; // на /me.php баланс EUN есть, а бонуса +X% нет
        }
        return null;
    };

    const parseBonusUntil = (txt) => {
        const m = txt.match(/[\d.]+\s*EUN\s*\+{1,2}\s*\d+(?:\.\d+)?\s*%\s*до\s*(\d{2}):(\d{2})\s*(\d{2})\.(\d{2})/i);
        if (!m) return 0;
        const now = new Date();
        const year = now.getFullYear();
        const d = new Date(year, parseInt(m[4], 10) - 1, parseInt(m[3], 10), parseInt(m[1], 10), parseInt(m[2], 10), 0);
        return d.getTime() || 0;
    };

    const setBankRate = (cfg, newRate) => {
        if (newRate && newRate !== cfg.bankRate) {
            cfg.prevBankRate = cfg.bankRate;
            cfg.bankRate = newRate;
            cfg.rateHistory = Array.isArray(cfg.rateHistory) ? cfg.rateHistory : [];
            cfg.rateHistory.unshift({ rate: newRate, prev: cfg.prevBankRate, ts: Date.now() });
            cfg.rateHistory = cfg.rateHistory.slice(0, 10);
        }
        cfg.bankUpdatedAt = Date.now();
    };

    const fetchPageText = async (url) => {
        const r = await fetch(url, { credentials: 'same-origin' });
        const buf = await r.arrayBuffer();
        const html = new TextDecoder('windows-1251').decode(buf);
        const doc = new DOMParser().parseFromString(html, 'text/html');
        return doc.body ? doc.body.innerText : html;
    };

    const parseBoardLotsFromDoc = (doc) => {
        const tbl = Array.from(doc.querySelectorAll('table')).find((t) => t.innerText.includes('ГБ за EUN'));
        if (!tbl) return [];
        const lots = [];
        for (const tr of tbl.querySelectorAll('tr')) {
            const tds = tr.querySelectorAll('td');
            if (tds.length < 4) continue;
            const eunMatch = tds[1].innerText.replace(/,/g, '').match(/(\d+(?:\.\d+)?)/);
            const priceMatch = tds[3].innerText.replace(/,/g, '').match(/(\d+)/);
            if (!eunMatch || !priceMatch) continue;
            const cleanEun = parseFloat(eunMatch[1]);
            const priceGb = parseInt(priceMatch[1], 10);
            if (!(cleanEun > 0 && priceGb > 0)) continue;
            const name = (tds[0].innerText || '').split('\n')[0].trim().slice(0, 35);
            lots.push({
                name,
                cleanEun,
                priceGb,
                perEun: Math.round(priceGb / cleanEun)
            });
        }
        lots.sort((a, b) => a.perEun - b.perEun);
        return lots;
    };

    const applyBoardLots = (cfg, lots) => {
        if (!lots || !lots.length) return false;
        cfg.boardMinEunRate = lots[0].perEun;
        const top3 = lots.slice(0, 3);
        cfg.boardTop3AvgRate = Math.round(top3.reduce((s, x) => s + x.perEun, 0) / top3.length);
        cfg.boardTopLots = top3;
        cfg.boardUpdatedAt = Date.now();
        return true;
    };

    const syncBoardEunRate = async (cfg) => {
        try {
            const r = await fetch('/market.php?stage=21', { credentials: 'same-origin' });
            const buf = await r.arrayBuffer();
            const html = new TextDecoder('windows-1251').decode(buf);
            const doc = new DOMParser().parseFromString(html, 'text/html');
            const lots = parseBoardLotsFromDoc(doc);
            if (applyBoardLots(cfg, lots)) {
                saveCfg(cfg);
                return true;
            }
        } catch (e) {}
        return false;
    };

    const syncBankAndBonus = async (cfg, withBonus = true) => {
        let updated = false;
        try {
            const bankTxt = await fetchPageText('/bank/cash-change.php');
            const rate = parseBankRate(bankTxt);
            if (rate) {
                setBankRate(cfg, rate);
                updated = true;
            }
            const b1 = parseBonusPct(bankTxt);
            if (b1 !== null) {
                cfg.bonusPct = b1;
                cfg.bonusUpdatedAt = Date.now();
                updated = true;
            }
        } catch (e) {}
        if (withBonus) {
            await sleep(400);
            try {
                const meTxt = await fetchPageText('/me.php');
                const b2 = parseBonusPct(meTxt);
                if (b2 !== null) {
                    cfg.bonusPct = b2;
                    cfg.bonusUpdatedAt = Date.now();
                    updated = true;
                }
                const until = parseBonusUntil(meTxt);
                if (until) {
                    cfg.bonusUntil = until;
                    updated = true;
                }
            } catch (e) {}
        }
        if (updated) saveCfg(cfg);
        return updated;
    };

    // 0. На странице персонажа /me.php считываем актуальный бонус и срок действия
    if (location.pathname.includes('/me.php')) {
        const cfg = loadCfg();
        const txt = document.body.innerText || '';
        const b = parseBonusPct(txt);
        const until = parseBonusUntil(txt);
        if (b !== null) {
            cfg.bonusPct = b;
            cfg.bonusUpdatedAt = Date.now();
        }
        if (until) cfg.bonusUntil = until;
        if (b !== null || until) saveCfg(cfg);
        return;
    }

    // 1. На странице /bank/cash-change.php — автопарсинг курса, мониторинг обновления и переплавка EUN -> Гб
    if (location.pathname.includes('/bank/cash-change.php')) {
        const parseBalance = (t) => {
            const m = t.match(/Ваш счет:\s*([\d.]+)\s*EUN/i);
            return m ? parseFloat(m[1]) : null;
        };

        const txt = document.body.innerText || '';
        const cfg = loadCfg();
        const rate = parseBankRate(txt);
        if (rate) setBankRate(cfg, rate);
        const balInit = parseBalance(txt);
        if (balInit !== null) cfg.eunBalance = balInit;
        const b = parseBonusPct(txt);
        if (b !== null) {
            cfg.bonusPct = b;
            cfg.bonusUpdatedAt = Date.now();
        }
        saveCfg(cfg);

        const form = document.querySelector('form[action*="cash-change.php"]') || document.querySelector('input[name="change"]')?.closest('form');
        const input = document.querySelector('input[name="change"]') || document.querySelector('input[placeholder*="EUN" i]');
        if (input && form) {
            const panel = document.createElement('div');
            panel.id = 'gwth-melt-panel';
            panel.style.cssText = 'margin:10px auto;padding:12px 14px;background:#0f172a;color:#e2e8f0;border:1px solid #334155;border-radius:10px;max-width:520px;font:12px/1.45 sans-serif;text-align:left;box-shadow:0 4px 16px rgba(0,0,0,.35);';

            const submitMelt = (amount) => {
                if (!amount || amount <= 0) return;
                input.value = amount.toFixed(2).replace(/\.00$/, '');
                const c = loadCfg();
                c.autoMeltSubmit = false; // защита от повторного автосабмита после перезагрузки
                saveCfg(c);
                form.submit();
            };

            let monitorTimer = null;
            const renderPanel = (statusMsg = '') => {
                const c = loadCfg();
                const bal = Number.isFinite(c.eunBalance) ? c.eunBalance : 0;
                const reserve = Math.max(0, Number(c.reserveEun) || 0);
                const toMelt = Math.max(0, +(bal - reserve).toFixed(2));
                const totalGb = Math.floor(toMelt * c.bankRate);
                const diff = c.bankRate - (c.prevBankRate || c.bankRate);
                const diffHtml = diff > 0
                    ? `<span style="color:#4ade80;">(+${fmt(diff)})</span>`
                    : (diff < 0 ? `<span style="color:#f87171;">(${fmt(diff)})</span>` : `<span style="color:#94a3b8;">(без изм.)</span>`);
                const isProfitable = c.bankRate >= (c.targetMeltRate || 0);
                panel.style.borderColor = (isProfitable && toMelt > 0) ? '#22c55e' : '#334155';

                const histHtml = (c.rateHistory || []).slice(0, 4).map((h) => {
                    const d = new Date(h.ts).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
                    return `<span style="background:#1e293b;padding:2px 6px;border-radius:4px;">${d}: <b>${fmt(h.rate)}</b></span>`;
                }).join(' ');

                panel.innerHTML = `
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                        <b style="color:#38bdf8;font-size:13px;">🔥 Переплавка EUN → Гб (Госбанк)</b>
                        <span style="font-size:11px;color:#94a3b8;">Курс: <b style="color:#fff;">${fmt(c.bankRate)}</b> ${diffHtml}</span>
                    </div>
                    <div style="margin-bottom:8px;">
                        На счету: <b>${bal.toFixed(2)} EUN</b> · К переплавке: <b style="color:#fbbf24;">${toMelt} EUN</b> = <b style="color:#4ade80;">${fmt(totalGb)} Гб</b>
                    </div>
                    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px;">
                        <label style="font-size:11px;">Порог курса:
                            <input id="gwth-target-rate" type="number" step="100" value="${c.targetMeltRate}" style="width:82px;padding:3px 5px;border-radius:4px;border:1px solid #475569;background:#1e293b;color:#fff;">
                        </label>
                        <label style="font-size:11px;">Резерв EUN:
                            <input id="gwth-reserve-eun" type="number" step="1" min="0" value="${reserve}" style="width:60px;padding:3px 5px;border-radius:4px;border:1px solid #475569;background:#1e293b;color:#fff;">
                        </label>
                    </div>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px;">
                        <button type="button" id="gwth-fill-btn" style="padding:4px 9px;border-radius:5px;border:0;background:#2563eb;color:#fff;cursor:pointer;">Подставить ${toMelt}</button>
                        <button type="button" id="gwth-melt-now-btn" style="padding:4px 10px;border-radius:5px;border:0;background:#16a34a;color:#fff;font-weight:bold;cursor:pointer;">Переплавить сейчас</button>
                        <button type="button" id="gwth-mon-btn" style="padding:4px 9px;border-radius:5px;border:0;background:${c.autoMeltMonitor ? '#0d9488' : '#334155'};color:#fff;cursor:pointer;">Монитор 60с: ${c.autoMeltMonitor ? 'ВКЛ' : 'ВЫКЛ'}</button>
                    </div>
                    <label style="display:flex;align-items:center;gap:6px;font-size:11px;cursor:pointer;margin-bottom:${histHtml || statusMsg ? '6px' : '0'};">
                        <input id="gwth-auto-sub" type="checkbox" ${c.autoMeltSubmit ? 'checked' : ''}>
                        Авто-переплавка сразу в Гб при курсе &ge; ${fmt(c.targetMeltRate)}
                    </label>
                    ${histHtml ? `<div style="font-size:11px;color:#94a3b8;display:flex;gap:4px;flex-wrap:wrap;align-items:center;">История: ${histHtml}</div>` : ''}
                    ${statusMsg ? `<div style="font-size:11px;color:#fbbf24;margin-top:4px;">${statusMsg}</div>` : ''}
                `;

                panel.querySelector('#gwth-target-rate').onchange = (e) => {
                    const nc = loadCfg();
                    nc.targetMeltRate = Math.max(100000, parseInt(e.target.value, 10) || 170000);
                    saveCfg(nc);
                    renderPanel();
                };
                panel.querySelector('#gwth-reserve-eun').onchange = (e) => {
                    const nc = loadCfg();
                    nc.reserveEun = Math.max(0, parseFloat(e.target.value) || 0);
                    saveCfg(nc);
                    renderPanel();
                };
                panel.querySelector('#gwth-fill-btn').onclick = () => {
                    input.value = toMelt.toString();
                    input.focus();
                };
                panel.querySelector('#gwth-melt-now-btn').onclick = () => {
                    if (toMelt <= 0) return;
                    if (confirm(`Обменять ${toMelt} EUN по курсу ${fmt(c.bankRate)} за ${fmt(totalGb)} Гб?`)) {
                        submitMelt(toMelt);
                    }
                };
                panel.querySelector('#gwth-auto-sub').onchange = (e) => {
                    const nc = loadCfg();
                    if (e.target.checked && !confirm(`Включить АВТО-ОБМЕН ${toMelt} EUN в Гб, как только курс станет >= ${fmt(nc.targetMeltRate)}?`)) {
                        e.target.checked = false;
                        return;
                    }
                    nc.autoMeltSubmit = e.target.checked;
                    saveCfg(nc);
                    renderPanel();
                };
                panel.querySelector('#gwth-mon-btn').onclick = () => {
                    const nc = loadCfg();
                    nc.autoMeltMonitor = !nc.autoMeltMonitor;
                    saveCfg(nc);
                    setupMonitor();
                    renderPanel(nc.autoMeltMonitor ? 'Мониторинг курса запущен (каждые 60 сек)' : 'Мониторинг остановлен');
                };
            };

            const checkBankOnce = async () => {
                try {
                    const r = await fetch('/bank/cash-change.php', { credentials: 'same-origin' });
                    const buf = await r.arrayBuffer();
                    const html = new TextDecoder('windows-1251').decode(buf);
                    const doc = new DOMParser().parseFromString(html, 'text/html');
                    const t = doc.body ? doc.body.innerText : html;
                    const newRate = parseBankRate(t);
                    const newBal = parseBalance(t);
                    const newLopata = doc.querySelector('input[name="lopata"]')?.value;
                    if (newLopata) {
                        const curLopata = form.querySelector('input[name="lopata"]');
                        if (curLopata) curLopata.value = newLopata;
                    }
                    const nc = loadCfg();
                    if (newRate) setBankRate(nc, newRate);
                    if (newBal !== null) nc.eunBalance = newBal;
                    saveCfg(nc);

                    const toMelt = Math.max(0, +((nc.eunBalance || 0) - (nc.reserveEun || 0)).toFixed(2));
                    if (nc.bankRate >= nc.targetMeltRate && toMelt > 0) {
                        document.title = `🔥 EUN ${fmt(nc.bankRate)}! | Госбанк`;
                        if (nc.autoMeltSubmit) {
                            submitMelt(toMelt);
                            return;
                        }
                        renderPanel(`🔥 Порог достигнут (${fmt(nc.bankRate)} >= ${fmt(nc.targetMeltRate)})!`);
                    } else {
                        renderPanel(`Проверено в ${new Date().toLocaleTimeString('ru-RU')}`);
                    }
                } catch (e) {
                    renderPanel('Ошибка проверки курса: ' + e.message);
                }
            };

            const setupMonitor = () => {
                if (monitorTimer) {
                    clearInterval(monitorTimer);
                    monitorTimer = null;
                }
                if (loadCfg().autoMeltMonitor) {
                    monitorTimer = setInterval(checkBankOnce, 60000);
                }
            };

            form.parentNode.insertBefore(panel, form.nextSibling);
            renderPanel();
            setupMonitor();
        }
        return;
    }

    // 2. На /sms-chat.php добавляем кнопки-шаблоны (вставка текста без автоотправки)
    if (location.pathname.includes('/sms-chat.php')) {
        const injectTemplates = () => {
            const ta = document.querySelector('textarea');
            if (!ta || document.querySelector('#gwth-sms-tpl')) return;
            const bar = document.createElement('div');
            bar.id = 'gwth-sms-tpl';
            bar.style.cssText = 'display:flex;gap:6px;margin-bottom:6px;flex-wrap:wrap;';
            const templates = [
                { label: 'Куплю EUN на счёт', text: 'Привет! Куплю EUN на счёт, оплата сразу в Гб.' },
                { label: 'Актуально?', text: 'Привет! По теме с EUN ещё актуально?' },
                { label: 'Заберу всё', text: 'Привет! Заберу весь объём прямо сейчас, переводи на счёт.' }
            ];
            templates.forEach((tpl) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.textContent = tpl.label;
                btn.style.cssText = 'padding:3px 8px;border-radius:4px;border:1px solid #475569;background:#1e293b;color:#f8fafc;cursor:pointer;font:11px sans-serif;';
                btn.onclick = () => {
                    ta.value = tpl.text;
                    ta.dispatchEvent(new Event('input', { bubbles: true }));
                    ta.focus();
                };
                bar.appendChild(btn);
            });
            ta.parentNode.insertBefore(bar, ta);
        };
        injectTemplates();
        setTimeout(injectTemplates, 600);
        return;
    }

    // 3. На /market.php показываем информер курса обновления (выкупа лома), калькулятор обновления шмоток и подсвечиваем лоты на ?stage=21
    if (location.pathname.includes('/market.php')) {
        const cfg = loadCfg();
        const bar = document.createElement('div');
        bar.style.cssText = 'position:fixed;bottom:12px;right:12px;z-index:9999;background:#0f172a;color:#f8fafc;padding:10px 13px;border-radius:10px;font:12px/1.45 sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.45);border:1px solid #334155;min-width:270px;max-width:340px;';

        const processMarketRows = () => {
            if (!location.search.includes('stage=21')) return;
            const lots = parseBoardLotsFromDoc(document);
            if (applyBoardLots(cfg, lots)) saveCfg(cfg);

            const tbl = Array.from(document.querySelectorAll('table')).find((t) => t.innerText.includes('ГБ за EUN'));
            if (!tbl) return;
            const rows = Array.from(tbl.querySelectorAll('tr'));
            for (const tr of rows) {
                const tds = tr.querySelectorAll('td');
                if (tds.length < 4) continue;
                const eunMatch = tds[1].innerText.replace(/,/g, '').match(/(\d+(?:\.\d+)?)/);
                const priceMatch = tds[3].innerText.replace(/,/g, '').match(/(\d+)/);
                if (!eunMatch || !priceMatch) continue;
                const cleanEun = parseFloat(eunMatch[1]);
                const priceGb = parseInt(priceMatch[1], 10);
                if (!(cleanEun > 0 && priceGb > 0)) continue;

                const cleanPrice = priceGb / cleanEun;
                const profitGb = cleanEun * cfg.bankRate - priceGb;

                const old = tds[0].querySelector('.gwth-mbadge');
                if (old) old.remove();
                const badge = document.createElement('div');
                badge.className = 'gwth-mbadge';
                if (profitGb > 0) {
                    tr.style.backgroundColor = '#dcfce7';
                    badge.style.cssText = 'margin-top:2px;padding:1px 5px;border-radius:4px;background:#16a34a;color:#fff;font-size:10px;font-weight:bold;display:inline-block;';
                    badge.textContent = `+${fmt(profitGb)} Гб к госбанку (${fmt(cleanPrice)}/EUN)`;
                } else {
                    tr.style.backgroundColor = '';
                    badge.style.cssText = 'margin-top:2px;padding:1px 5px;border-radius:4px;background:#475569;color:#e2e8f0;font-size:10px;display:inline-block;';
                    badge.textContent = `${fmt(cleanPrice)} Гб/EUN`;
                }
                tds[0].appendChild(badge);
            }
        };

        const renderBar = () => {
            processMarketRows();
            const c = loadCfg();
            const breakeven = Math.floor(c.bankRate * (1 + c.bonusPct / 100));
            const boardRate = c.boardMinEunRate || c.marketSchetRate || 180000;
            const gainPerEun = boardRate - c.bankRate;
            const oldEun = Number(c.meltOldEun) || 60;
            const newEun = Number(c.meltNewEun) || 65;
            const diffEun = +(newEun - oldEun).toFixed(2);
            const feeGb = Math.round(diffEun * boardRate);
            const vsBankGb = Math.round(diffEun * gainPerEun);

            const topHtml = (c.boardTopLots || []).slice(0, 3).map((l, i) =>
                `<div style="font-size:10px;color:#cbd5e1;">${i + 1}. ${escapeHtml(l.name)} (${l.cleanEun} EUN) → <b style="color:#38bdf8;">${fmt(l.perEun)}</b>/EUN</div>`
            ).join('');

            bar.innerHTML = `
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
                    <b style="color:#38bdf8;">GW TradeHelper v1.4.1</b>
                    <button id="gwth-board-sync" type="button" style="padding:2px 7px;border-radius:4px;border:0;background:#0f766e;color:#fff;cursor:pointer;font-size:10px;">🔄 С доски</button>
                </div>
                <div>Курс обновления (доска): <b style="color:#4ade80;font-size:13px;">${fmt(boardRate)} Гб/EUN</b></div>
                <div style="font-size:11px;color:#94a3b8;">Топ-3 средн.: <b>${fmt(c.boardTop3AvgRate || boardRate)}</b> · Госбанк: ${fmt(c.bankRate)} (<span style="color:#4ade80;">+${fmt(gainPerEun)}/EUN</span>)</div>
                <div style="font-size:11px;color:#94a3b8;margin-bottom:6px;">Бонус +${c.bonusPct}% (на счёт): <b style="color:#facc15">${fmt(breakeven)}</b></div>
                ${topHtml ? `<div style="margin-bottom:6px;padding:4px 6px;background:#1e293b;border-radius:5px;">${topHtml}</div>` : ''}
                <div style="padding-top:6px;border-top:1px solid #334155;">
                    <div style="font-size:11px;font-weight:bold;color:#fbbf24;margin-bottom:4px;">Калькулятор обновления шмотки:</div>
                    <div style="display:flex;gap:6px;align-items:center;font-size:11px;margin-bottom:4px;">
                        В гос: <input id="gwth-old-eun" type="number" value="${oldEun}" style="width:48px;padding:2px 4px;border-radius:4px;border:1px solid #475569;background:#1e293b;color:#fff;">
                        Новая: <input id="gwth-new-eun" type="number" value="${newEun}" style="width:48px;padding:2px 4px;border-radius:4px;border:1px solid #475569;background:#1e293b;color:#fff;">
                        <span>(${diffEun >= 0 ? '+' : ''}${diffEun} EUN)</span>
                    </div>
                    <div style="font-size:11px;">Доплата по доске: <b style="color:#4ade80;">${fmt(feeGb)} Гб</b> <span style="color:#94a3b8;">(${vsBankGb >= 0 ? '+' : ''}${fmt(vsBankGb)} к госбанку)</span></div>
                </div>
            `;

            bar.querySelector('#gwth-board-sync').onclick = async () => {
                const ok = await syncBoardEunRate(loadCfg());
                if (ok) renderBar();
            };
            bar.querySelector('#gwth-old-eun').onchange = (e) => {
                const nc = loadCfg();
                nc.meltOldEun = parseFloat(e.target.value) || 0;
                saveCfg(nc);
                renderBar();
            };
            bar.querySelector('#gwth-new-eun').onchange = (e) => {
                const nc = loadCfg();
                nc.meltNewEun = parseFloat(e.target.value) || 0;
                saveCfg(nc);
                renderBar();
            };
        };

        renderBar();
        document.body.appendChild(bar);
        if (!location.search.includes('stage=21') && Date.now() - (cfg.boardUpdatedAt || 0) > BANK_TTL_MS) {
            syncBoardEunRate(cfg).then((ok) => { if (ok) renderBar(); });
        }
        if (Date.now() - cfg.bankUpdatedAt > BANK_TTL_MS || Date.now() - cfg.bonusUpdatedAt > BANK_TTL_MS) {
            syncBankAndBonus(cfg, true).then((ok) => { if (ok) renderBar(); });
        }
        return;
    }

    // 4. На /threads.php?fid=35 панель управления, подсветка тем и ручная проверка статуса
    if (location.pathname.includes('/threads.php')) {
        let cfg = loadCfg();
        const closedCache = new Map();

        const panel = document.createElement('div');
        panel.style.cssText = 'margin:8px auto;padding:10px 14px;background:#0f172a;color:#e2e8f0;border-radius:8px;font:12px/1.5 Arial,sans-serif;max-width:1120px;border:1px solid #334155;display:flex;flex-direction:column;gap:8px;';

        const getBreakeven = () => cfg.bankRate * (1 + cfg.bonusPct / 100);
        const getThreshold = () => cfg.mode === 'bonus'
            ? getBreakeven() - (cfg.bufferGb || 0)
            : cfg.marketSchetRate * 0.9;

        const formatAge = (ts) => {
            if (!ts) return 'не обновл.';
            const mins = Math.floor((Date.now() - ts) / 60000);
            if (mins < 1) return 'только что';
            if (mins < 60) return `${mins}м назад`;
            return `${Math.floor(mins / 60)}ч назад`;
        };

        const formatLeft = (untilTs) => {
            if (!untilTs || untilTs <= Date.now()) return '';
            const mins = Math.floor((untilTs - Date.now()) / 60000);
            const h = Math.floor(mins / 60);
            const m = mins % 60;
            return `⏳ ${h}ч ${m}м`;
        };

        const renderPanel = () => {
            const threshold = Math.floor(getThreshold());
            const breakeven = Math.floor(getBreakeven());
            const delta = cfg.prevBankRate ? cfg.bankRate - cfg.prevBankRate : 0;
            const deltaHtml = delta !== 0
                ? `<span style="color:${delta > 0 ? '#4ade80' : '#f87171'};font-size:11px;">(${delta > 0 ? '▲ +' : '▼ '}${fmt(delta)})</span>`
                : '';
            const leftStr = formatLeft(cfg.bonusUntil);
            const modeLabel = cfg.mode === 'bonus' ? 'Порог (с буф.):' : 'Макс. лом (90% без бонуса):';
            const boardRate = cfg.boardMinEunRate || 0;
            const boardK = boardRate ? Math.floor(boardRate / 1000) : 180;
            panel.innerHTML = `
                <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:space-between;">
                    <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
                        <span style="font-weight:bold;color:#38bdf8;">GW TradeHelper v1.4.2</span>
                        <select id="gwth-mode" style="padding:2px 6px;border-radius:4px;border:1px solid #475569;background:#1e293b;color:#fff;">
                            <option value="bonus" ${cfg.mode === 'bonus' ? 'selected' : ''}>Режим: Бонус (на счёт) → Госбанк</option>
                            <option value="spread" ${cfg.mode === 'spread' ? 'selected' : ''}>Режим: Лом → Гос 90% → Счёт</option>
                        </select>
                        ${cfg.mode === 'bonus' ? `
                            <label title="Обновлено: ${formatAge(cfg.bankUpdatedAt)}">Госбанк: <input id="gwth-rate" type="number" value="${cfg.bankRate}" style="width:70px;padding:2px 4px;border-radius:4px;border:1px solid #475569;background:#1e293b;color:#fff;"> ${deltaHtml}</label>
                            <label title="Обновлено: ${formatAge(cfg.bonusUpdatedAt)}">Бонус (%): <input id="gwth-bonus" type="number" value="${cfg.bonusPct}" min="0" max="50" style="width:42px;padding:2px 4px;border-radius:4px;border:1px solid #475569;background:#1e293b;color:#fff;"></label>
                            ${leftStr ? `<span style="color:#facc15;font-size:11px;">${leftStr}</span>` : ''}
                            <label title="Запас на случай снижения курса госбанка">Буфер: <input id="gwth-buf" type="number" value="${cfg.bufferGb || 0}" step="500" min="0" style="width:56px;padding:2px 4px;border-radius:4px;border:1px solid #475569;background:#1e293b;color:#fff;"></label>
                        ` : `
                            <label>Счёт (рынок): <input id="gwth-mrate" type="number" value="${cfg.marketSchetRate}" style="width:74px;padding:2px 4px;border-radius:4px;border:1px solid #475569;background:#1e293b;color:#fff;"></label>
                        `}
                        <span title="Чистый безубыток: ${fmt(breakeven)} Гб">${modeLabel} <b style="color:#4ade80;font-size:13px;">${fmt(threshold)} Гб</b></span>
                        <span title="Минимальный лом с доски /market.php?stage=21 (${formatAge(cfg.boardUpdatedAt)})" style="padding:2px 7px;border-radius:5px;background:#1e293b;border:1px solid #475569;">Доска (обновление): <b style="color:#fbbf24;">${boardRate ? fmt(boardRate) : '—'} Гб/EUN</b></span>
                        <button id="gwth-copy-topic" type="button" title="Скопировать заголовок топика об обновлении" style="padding:2px 7px;border-radius:4px;border:1px solid #475569;background:#1e293b;color:#fbbf24;cursor:pointer;font-size:11px;">📋 [G] обновлю по ${boardK}к</button>
                    </div>
                    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                        <label style="cursor:pointer;"><input id="gwth-g" type="checkbox" ${cfg.onlyG ? 'checked' : ''}> Только [G]</label>
                        <label style="cursor:pointer;"><input id="gwth-schet" type="checkbox" ${cfg.onlySellSchet ? 'checked' : ''}> Продажа на счёт</label>
                        <label style="cursor:pointer;"><input id="gwth-prof" type="checkbox" ${cfg.onlyProfit ? 'checked' : ''}> Только выгодные</label>
                        <button id="gwth-sync" type="button" style="padding:3px 8px;border-radius:4px;border:none;background:#0f766e;color:#fff;cursor:pointer;font-size:11px;">🔄 Курс/Доска</button>
                        <button id="gwth-check" type="button" style="padding:3px 8px;border-radius:4px;border:none;background:#0284c7;color:#fff;cursor:pointer;font-size:11px;">🔄 Проверить открытые</button>
                    </div>
                </div>
                <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;font-size:11px;color:#94a3b8;border-top:1px solid #1e293b;padding-top:6px;">
                    <span>Разделы:</span>
                    <a href="/threads.php?fid=35" style="color:#38bdf8;text-decoration:none;">High-Tech (35)</a>
                    <a href="/threads.php?fid=34" style="color:#cbd5e1;text-decoration:none;">Недвижимость (34)</a>
                    <a href="/threads.php?fid=54" style="color:#cbd5e1;text-decoration:none;">Аренда недвиги (54)</a>
                    <a href="/threads.php?fid=47" style="color:#cbd5e1;text-decoration:none;">Моды (47)</a>
                    <a href="/threads.php?fid=48" style="color:#cbd5e1;text-decoration:none;">Эконом/Outland (48)</a>
                    <a href="/market.php?stage=21" style="color:#facc15;text-decoration:none;">Доска High-Tech</a>
                    <a href="/bank/cash-change.php" style="color:#4ade80;text-decoration:none;">Госбанк (сдача EUN)</a>
                </div>
            `;

            panel.querySelector('#gwth-mode').onchange = (e) => { cfg.mode = e.target.value; saveCfg(cfg); processRows(); renderPanel(); };
            const rIn = panel.querySelector('#gwth-rate');
            if (rIn) rIn.onchange = (e) => { setBankRate(cfg, Math.max(100000, parseInt(e.target.value, 10) || 165200)); saveCfg(cfg); processRows(); renderPanel(); };
            const bIn = panel.querySelector('#gwth-bonus');
            if (bIn) bIn.onchange = (e) => { cfg.bonusPct = Math.max(0, parseFloat(e.target.value) || 0); saveCfg(cfg); processRows(); renderPanel(); };
            const bufIn = panel.querySelector('#gwth-buf');
            if (bufIn) bufIn.onchange = (e) => { cfg.bufferGb = Math.max(0, parseInt(e.target.value, 10) || 0); saveCfg(cfg); processRows(); renderPanel(); };
            const mrIn = panel.querySelector('#gwth-mrate');
            if (mrIn) mrIn.onchange = (e) => { cfg.marketSchetRate = Math.max(100000, parseInt(e.target.value, 10) || 182000); saveCfg(cfg); processRows(); renderPanel(); };
            panel.querySelector('#gwth-g').onchange = (e) => { cfg.onlyG = e.target.checked; saveCfg(cfg); processRows(); };
            panel.querySelector('#gwth-schet').onchange = (e) => { cfg.onlySellSchet = e.target.checked; saveCfg(cfg); processRows(); };
            panel.querySelector('#gwth-prof').onchange = (e) => { cfg.onlyProfit = e.target.checked; saveCfg(cfg); processRows(); };
            panel.querySelector('#gwth-copy-topic').onclick = () => {
                const txt = `[G] обновлю шмотку по ${boardK}к`;
                navigator.clipboard?.writeText(txt).catch(() => {});
                const btn = panel.querySelector('#gwth-copy-topic');
                btn.textContent = '✓ Скопировано';
                setTimeout(() => { btn.textContent = `📋 [G] обновлю по ${boardK}к`; }, 1800);
            };
            panel.querySelector('#gwth-sync').onclick = async () => {
                const btn = panel.querySelector('#gwth-sync');
                btn.disabled = true;
                btn.textContent = '⏳ Синхр...';
                await Promise.all([syncBankAndBonus(cfg, true), syncBoardEunRate(cfg)]);
                renderPanel();
                processRows();
            };
            panel.querySelector('#gwth-check').onclick = checkOpenTopics;
        };

        const firstTable = document.querySelector('a[href*="messages.php?fid=35&tid="]')?.closest('table');
        if (firstTable && firstTable.parentNode) {
            firstTable.parentNode.insertBefore(panel, firstTable);
        } else {
            document.body.prepend(panel);
        }

        const processRows = () => {
            const threshold = getThreshold();
            const links = Array.from(document.querySelectorAll('a[href*="messages.php?fid=35&tid="]'));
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

                tr.dataset.gwthTid = tid;
                const oldBadge = tr.querySelector('.gwth-badge');
                if (oldBadge) oldBadge.remove();

                const t = title.toLowerCase();
                const isG = /\[[^\]]*(g|all)[^\]]*\]/i.test(title);
                const isSell = t.includes('прод') && !t.includes('купл');
                const isBuy = t.includes('купл');
                const hasSchet = t.includes('счет') || t.includes('счёт');
                const isArt = /(лом|нов|арт|снип|компас|обнов)/i.test(t) && !hasSchet;

                const pm = t.match(/(?:^|\s)по\s*(\d{3})(?!\s*(?:еун|уен|eun))/)
                    || t.match(/(\d{3})\s*к(?:\s|$|[^а-яa-z])/i)
                    || t.match(/(?:счет|счёт)\s*(\d{3})(?!\s*(?:еун|уен|eun))/);
                const price = pm ? parseInt(pm[1], 10) * 1000 : null;

                let isProfitRow = false;
                let badgeHtml = '';

                if (cfg.mode === 'bonus' && isSell && !isArt && /(еун|уен|eun)/i.test(t) && price) {
                    const diff = threshold - price;
                    const pct = (diff / price) * 100;
                    if (diff > 0) {
                        isProfitRow = true;
                        tr.style.backgroundColor = '#dcfce7';
                        badgeHtml = `<span class="gwth-badge" style="margin-left:6px;padding:1px 6px;border-radius:4px;background:#16a34a;color:#fff;font-size:11px;font-weight:bold;">+${fmt(diff)} Гб (${pct.toFixed(1)}%)</span>`;
                    } else {
                        tr.style.backgroundColor = '#fee2e2';
                        badgeHtml = `<span class="gwth-badge" style="margin-left:6px;padding:1px 6px;border-radius:4px;background:#dc2626;color:#fff;font-size:11px;">${fmt(diff)} Гб</span>`;
                    }
                } else if (cfg.mode === 'spread' && isArt && price) {
                    const diff = threshold - price;
                    if (diff > 0) {
                        isProfitRow = true;
                        tr.style.backgroundColor = '#dcfce7';
                        badgeHtml = `<span class="gwth-badge" style="margin-left:6px;padding:1px 6px;border-radius:4px;background:#16a34a;color:#fff;font-size:11px;font-weight:bold;">лом +${fmt(diff)} Гб</span>`;
                    } else {
                        tr.style.backgroundColor = '#fef9c3';
                        badgeHtml = `<span class="gwth-badge" style="margin-left:6px;padding:1px 6px;border-radius:4px;background:#ca8a04;color:#fff;font-size:11px;">арт/лом ${price / 1000}к</span>`;
                    }
                } else if (isArt && price) {
                    tr.style.backgroundColor = '#fef9c3';
                    badgeHtml = `<span class="gwth-badge" style="margin-left:6px;padding:1px 6px;border-radius:4px;background:#ca8a04;color:#fff;font-size:11px;">арт/лом ${price / 1000}к</span>`;
                } else if (isBuy && price) {
                    tr.style.backgroundColor = '';
                    badgeHtml = `<span class="gwth-badge" style="margin-left:6px;padding:1px 6px;border-radius:4px;background:#475569;color:#fff;font-size:11px;">скупка ${price / 1000}к</span>`;
                } else {
                    tr.style.backgroundColor = '';
                }

                if (closedCache.get(tid) === true) {
                    tr.style.opacity = '0.45';
                    badgeHtml += `<span class="gwth-badge" style="margin-left:4px;padding:1px 5px;border-radius:4px;background:#64748b;color:#fff;font-size:10px;">ЗАКРЫТО</span>`;
                } else {
                    tr.style.opacity = '';
                }

                if (badgeHtml) a.insertAdjacentHTML('afterend', badgeHtml);

                tr.dataset.gwthProfit = isProfitRow ? '1' : '0';
                let visible = true;
                if (cfg.onlyG && !isG) visible = false;
                if (cfg.onlySellSchet && !(isSell && !isArt)) visible = false;
                if (cfg.onlyProfit && !isProfitRow) visible = false;
                tr.style.display = visible ? '' : 'none';
            }
        };

        // Ручная проверка открытых выгодных тем (с паузой 1.1с, без фонового спама)
        const checkOpenTopics = async () => {
            const btn = panel.querySelector('#gwth-check');
            const rows = Array.from(document.querySelectorAll('tr[data-gwth-tid][data-gwth-profit="1"]'))
                .filter((tr) => tr.style.display !== 'none')
                .slice(0, 12);
            if (!rows.length) return;
            btn.disabled = true;
            const decoder = new TextDecoder('windows-1251');
            for (let i = 0; i < rows.length; i++) {
                const tid = rows[i].dataset.gwthTid;
                btn.textContent = `⏳ ${i + 1}/${rows.length}`;
                try {
                    const r = await fetch(`/messages.php?fid=35&tid=${tid}`);
                    const buf = await r.arrayBuffer();
                    const html = decoder.decode(buf);
                    const isClosed = /тема закрыта|топик закрыт|тема удалена/i.test(html) ||
                                     />[^<]*(?:продано|не актуально|неактуально|топ в топку)\s*</i.test(html);
                    closedCache.set(tid, isClosed);
                } catch (e) {}
                if (i < rows.length - 1) await sleep(1100);
            }
            btn.disabled = false;
            btn.textContent = '🔄 Проверить открытые';
            processRows();
        };

        if (Date.now() - (cfg.boardUpdatedAt || 0) > BANK_TTL_MS) {
            syncBoardEunRate(cfg).then((ok) => { if (ok) renderPanel(); });
        }
        renderPanel();
        processRows();

        // Мягкая автосинхронизация курса и бонуса, если кэш старше 10 минут
        if (Date.now() - cfg.bankUpdatedAt > BANK_TTL_MS) {
            syncBankAndBonus(cfg, true).then((ok) => {
                if (ok) {
                    renderPanel();
                    processRows();
                }
            });
        }
    }
})();
