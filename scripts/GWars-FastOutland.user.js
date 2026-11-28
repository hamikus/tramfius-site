// ==UserScript==
// @name         GWars FastOutland (Auto New Outland)
// @namespace    https://tramfius.ru/
// @version      1.2.1
// @description  При клике на кнопку АУТ в навигации автоматически определяет текущий порт (напрямую на /map.php или через ссылку "Морской порт") и мгновенно отправляет строго на Новый Аут (Overlord Point) с confirm=1.
// @author       ziller aka Хам_трамвайный
// @match        https://*.gwars.io/*
// @grant        none
// @run-at       document-end
// ==/UserScript==

(function () {
    'use strict';

    const showToast = (msg, isErr = false) => {
        const old = document.querySelector('#gwfo-toast');
        if (old) old.remove();
        const el = document.createElement('div');
        el.id = 'gwfo-toast';
        el.style.cssText = `position:fixed;bottom:14px;right:14px;z-index:99999;padding:8px 14px;border-radius:8px;font:12px/1.4 sans-serif;color:#fff;background:${isErr ? '#b91c1c' : '#0f766e'};box-shadow:0 4px 14px rgba(0,0,0,.35);`;
        el.textContent = msg;
        document.body.appendChild(el);
        setTimeout(() => el.remove(), 3500);
    };

    const pickNewOutlandUrl = (doc) => {
        // 1. Ищем ссылки seaway=1 на самой карте (исключая шапку навигации)
        const links = Array.from(doc.querySelectorAll('a[href*="seaway=1"]')).filter((a) => {
            const href = a.getAttribute('href') || '';
            // Исключаем захардкоженную кнопку АУТ в верхней панели
            if (a.innerText.trim() === 'АУТ' && href.includes('confirm=1')) return false;
            return /sectorin=\d+/i.test(href) && /sectorout=\d+/i.test(href);
        });

        if (links.length) {
            // Строго по тексту самой ссылки (Overlord Point) или sectorin=13 (Новый Аут)
            const target = links.find((a) => /overlord/i.test(a.innerText))
                || links.find((a) => /sectorin=13\b/i.test(a.getAttribute('href') || ''));
            if (!target) return null;
            const url = new URL(target.getAttribute('href'), location.origin);
            url.searchParams.set('confirm', '1');
            return url.toString();
        }

        // 2. Если вылет оформлен через <form action="map.move.php"> и <select name="sectorout">
        const forms = Array.from(doc.querySelectorAll('form[action*="map.move.php"]'));
        for (const f of forms) {
            const seaway = f.querySelector('input[name="seaway"]');
            const sectorin = f.querySelector('input[name="sectorin"], select[name="sectorin"]');
            const sectorout = f.querySelector('select[name="sectorout"], input[name="sectorout"]');
            if (!seaway || !sectorin || !sectorout) continue;

            let outVal = '';
            if (sectorout.tagName === 'SELECT') {
                const opts = Array.from(sectorout.options);
                const best = opts.find((o) => /overlord|оверлорд|новый|30\+/i.test(o.innerText))
                    || opts.find((o) => o.value && o.value !== '4' && !/ejection|старый/i.test(o.innerText));
                if (best) outVal = best.value;
            } else if (sectorout.value && sectorout.value !== '4') {
                outVal = sectorout.value;
            }
            if (sectorin.value && outVal) {
                return `${location.origin}/map.move.php?seaway=1&sectorin=${encodeURIComponent(sectorin.value)}&sectorout=${encodeURIComponent(outVal)}&confirm=1`;
            }
        }

        return null;
    };

    const fetchDoc = async (url) => {
        const r = await fetch(url, { credentials: 'same-origin' });
        const buf = await r.arrayBuffer();
        const html = new TextDecoder('windows-1251').decode(buf);
        return new DOMParser().parseFromString(html, 'text/html');
    };

    const getMapDoc = async () => {
        if (location.pathname === '/map.php') return document;
        return fetchDoc('/map.php');
    };

    document.addEventListener('click', async (e) => {
        const a = e.target.closest('a[href*="seaway=1"]');
        if (!a) return;
        if (a.innerText.trim() !== 'АУТ') return;

        e.preventDefault();
        showToast('Проверяю текущий порт для вылета на Новый Аут...');
        try {
            const doc = await getMapDoc();
            const rawHtml = doc.documentElement?.innerHTML || '';
            const bodyTxt = doc.body?.innerText || '';
            if (/подали заявку на бой|вы находитесь в бою/i.test(bodyTxt) || /b\.php\?bid=|var bid=/i.test(rawHtml)) {
                showToast('Нельзя вылететь: вы сейчас в бою или подали заявку', true);
                return;
            }
            let targetUrl = pickNewOutlandUrl(doc);
            if (!targetUrl) {
                const portLink = Array.from(doc.querySelectorAll('a')).find((el) => /Морской порт/i.test(el.innerText));
                if (portLink) {
                    const portDoc = await fetchDoc(portLink.getAttribute('href'));
                    targetUrl = pickNewOutlandUrl(portDoc);
                }
            }
            if (!targetUrl) {
                showToast('Вы не в порту (Морской порт не найден на /map.php)', true);
                return;
            }
            location.href = targetUrl;
        } catch (err) {
            showToast('Ошибка проверки порта: ' + err.message, true);
        }
    });
})();
