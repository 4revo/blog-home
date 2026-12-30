(function () {
    'use strict';

    var WEEKS = 26;
    var COLUMN_WIDTH = 13;
    var DAY_MS = 86400000;

    var grid = document.getElementById('heatmap-grid');
    var months = document.getElementById('heatmap-months');
    var summary = document.getElementById('heatmap-summary');
    var foot = document.querySelector('.heatmap-foot');
    if (!grid) return;

    function pad(value) {
        return value < 10 ? '0' + value : String(value);
    }

    function dateKey(date) {
        return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
    }

    function levelOf(count) {
        if (!count) return 0;
        if (count < 3) return 1;
        if (count < 7) return 2;
        if (count < 15) return 3;
        return 4;
    }

    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var start = new Date(today.getTime() - ((WEEKS - 1) * 7 + today.getDay()) * DAY_MS);

    var cells = {};
    var lastMonth = -1;

    for (var index = 0; index < WEEKS * 7; index++) {
        var date = new Date(start.getTime() + index * DAY_MS);
        var key = dateKey(date);
        var cell = document.createElement('div');
        cell.className = 'hm-cell';
        cell.dataset.date = key;
        cell.dataset.level = '0';
        cells[key] = cell;
        grid.appendChild(cell);

        if (index % 7 === 0) {
            var month = date.getMonth();
            if (month !== lastMonth) {
                lastMonth = month;
                var label = document.createElement('span');
                label.textContent = (month + 1) + '月';
                label.style.left = (index / 7 * COLUMN_WIDTH) + 'px';
                months.appendChild(label);
            }
        }
    }

    var tip = document.createElement('div');
    tip.className = 'hm-tip';
    document.body.appendChild(tip);

    function labelOf(key, count) {
        var parts = key.split('-');
        var text = Number(parts[1]) + '月' + Number(parts[2]) + '日';
        return text + ' · ' + (count ? count + ' 次访问' : '无访问');
    }

    grid.addEventListener('mouseover', function (event) {
        var cell = event.target.closest('.hm-cell');
        if (!cell || !cell.dataset.date) return;
        tip.textContent = labelOf(cell.dataset.date, Number(cell.dataset.count) || 0);
        tip.classList.add('show');
    });

    grid.addEventListener('click', function (event) {
        var cell = event.target.closest('.hm-cell');
        if (!cell || !cell.dataset.date) return;
        tip.textContent = labelOf(cell.dataset.date, Number(cell.dataset.count) || 0);
        var rect = cell.getBoundingClientRect();
        tip.style.left = Math.max(8, Math.min(rect.left, window.innerWidth - 160)) + 'px';
        tip.style.top = Math.max(8, rect.top - 30) + 'px';
        tip.classList.add('show');
        clearTimeout(tip._timer);
        tip._timer = setTimeout(function () {
            tip.classList.remove('show');
        }, 1800);
    });

    grid.addEventListener('mousemove', function (event) {
        if (!tip.classList.contains('show')) return;
        var left = event.clientX + 12;
        var top = event.clientY - 30;
        var width = tip.offsetWidth;
        if (left + width > window.innerWidth - 8) {
            left = event.clientX - width - 12;
        }
        if (top < 8) top = 8;
        tip.style.left = left + 'px';
        tip.style.top = top + 'px';
    });

    grid.addEventListener('mouseout', function (event) {
        if (event.target.closest('.hm-cell')) {
            tip.classList.remove('show');
        }
    });

    function setSummary(total, todayCount) {
        if (typeof total !== 'number') {
            summary.textContent = '统计服务暂不可用';
            return;
        }
        summary.textContent = '今日 ' + (todayCount || 0) + ' 次 · 累计 ' + total.toLocaleString() + ' 次';
    }

    function paint(data) {
        if (!data || !data.days) {
            setSummary();
            return;
        }
        for (var key in cells) {
            if (!Object.prototype.hasOwnProperty.call(cells, key)) continue;
            var count = Number(data.days[key]) || 0;
            cells[key].dataset.count = count;
            cells[key].dataset.level = String(levelOf(count));
        }
        setSummary(Number(data.total), Number(data.today));
    }

    function load() {
        fetch('./api/visits', { headers: { Accept: 'application/json' } })
            .then(function (response) {
                if (!response.ok) throw new Error('bad status');
                return response.json();
            })
            .then(paint)
            .catch(function () {
                setSummary();
                if (foot) foot.textContent = '统计接口连接失败，请稍后刷新';
            });
    }

    function countVisit() {
        var counted = false;
        try {
            counted = sessionStorage.getItem('visit-counted') === '1';
        } catch (err) {
            counted = false;
        }
        if (counted) return Promise.resolve();
        try {
            sessionStorage.setItem('visit-counted', '1');
        } catch (err) {
            /* 隐私模式下忽略 */
        }
        return fetch('./api/visit', { method: 'POST', headers: { Accept: 'application/json' } })
            .then(function (response) {
                return response.ok ? response.json() : null;
            })
            .then(function (data) {
                if (data) setSummary(Number(data.total), Number(data.today));
            })
            .catch(function () {
                /* 计数失败不影响页面 */
            });
    }

    countVisit().then(load);
})();
