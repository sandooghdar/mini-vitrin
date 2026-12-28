/* jalali.js — تقویم شمسی (جلالی) مشترک برنامک و پنل ادمین
   تبدیل جلالی↔میلادی (الگوریتم استاندارد جلالی)، ارقام فارسی، ماه‌ها،
   و انتخابگر تقویم با ساعت (وزیرمتن). */
(function (global) {
  'use strict';

  var JMONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
    'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
  var JDAYS = ['شنبه', 'یک‌شنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنج‌شنبه', 'جمعه'];

  function div(a, b) { return ~~(a / b); }
  function mod(a, b) { return a - ~~(a / b) * b; }

  // الگوریتم استاندارد جلالی (jalaali-js)
  function jalCal(jy) {
    var breaks = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 1701, 1791, 1866, 2322, 2394, 2456, 3178];
    var bl = breaks.length, gy = jy + 621, leapJ = -14, jp = breaks[0], jm, jump = 0, leap, n, i;
    for (i = 1; i < bl; i += 1) {
      jm = breaks[i]; jump = jm - jp;
      if (jy < jm) break;
      leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
      jp = jm;
    }
    n = jy - jp;
    leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
    if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
    var leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
    var march = 20 + leapJ - leapG;
    if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
    leap = mod(mod(n + 1, 33) - 1, 4);
    if (leap === -1) leap = 4;
    return { leap: leap, gy: gy, march: march };
  }

  function g2d(gy, gm, gd) {
    var d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
    d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
    return d;
  }

  function d2g(jdn) {
    var j = 4 * jdn + 139361631;
    j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
    var i = div(mod(j, 1461), 4) * 5 + 308;
    var gd = div(mod(i, 153), 5) + 1, gm = mod(div(i, 153), 12) + 1, gy = div(j, 1461) - 100100 + div(8 - gm, 6);
    return { gy: gy, gm: gm, gd: gd };
  }

  function j2d(jy, jm, jd) {
    var r = jalCal(jy);
    return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
  }

  function d2j(jdn) {
    var gy = d2g(jdn).gy, jy = gy - 621, r = jalCal(jy), jdn1f = g2d(gy, 3, r.march), jd, jm, k;
    k = jdn - jdn1f;
    if (k >= 0) {
      if (k <= 185) { jm = 1 + div(k, 31); jd = mod(k, 31) + 1; return { jy: jy, jm: jm, jd: jd }; }
      k = k - 186;
    } else {
      jy = jy - 1; k = k + 179;
      if (r.leap === 1) k = k + 1;
    }
    jm = 7 + div(k, 30); jd = mod(k, 30) + 1;
    return { jy: jy, jm: jm, jd: jd };
  }

  function toJalaali(date) {
    return d2j(g2d(date.getFullYear(), date.getMonth() + 1, date.getDate()));
  }

  function toGregorian(jy, jm, jd) {
    return d2g(j2d(jy, jm, jd));
  }

  function jMonthLength(jy, jm) {
    if (jm <= 6) return 31;
    if (jm <= 11) return 30;
    return jalCal(jy).leap === 0 ? 30 : 29;
  }

  var FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
  function faNum(n) { return String(n).replace(/\d/g, function (d) { return FA_DIGITS[+d]; }); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  // Date → «۱۴۰۵/۱۰/۰۷» (یا با ساعت: «۱۴۰۵/۱۰/۰۷ ۱۸:۳۰»)
  function formatJDate(date, withTime) {
    var j = toJalaali(date);
    var s = faNum(j.jy) + '/' + faNum(pad2(j.jm)) + '/' + faNum(pad2(j.jd));
    if (withTime) s += ' ' + faNum(pad2(date.getHours())) + ':' + faNum(pad2(date.getMinutes()));
    return s;
  }

  // رشتهٔ انتخابگر «1405/10/07» + «18:30» → Date محلی
  function parseJInput(jstr, tstr) {
    var p = String(jstr || '').trim().split(/[\D]+/).filter(Boolean).map(Number);
    if (p.length < 3) return null;
    var g = toGregorian(p[0], p[1], p[2]);
    var t = String(tstr || '00:00').trim().split(':').map(Number);
    return new Date(g.gy, g.gm - 1, g.gd, t[0] || 0, t[1] || 0, 0, 0);
  }

  // ─── انتخابگر تقویم شمسی (پاپ‌آپ) ────────────────────────────────
  // jalaliPicker({ anchor, withTime, value: Date, onPick: fn(Date) })
  function jalaliPicker(opts) {
    var withTime = !!opts.withTime;
    var cur = opts.value ? new Date(opts.value) : new Date();
    var jc = toJalaali(cur);
    var viewY = jc.jy, viewM = jc.jm;
    var hh = cur.getHours(), mm = cur.getMinutes();

    var pop = document.createElement('div');
    pop.className = 'jpicker';
    pop.dir = 'rtl';
    document.body.appendChild(pop);

    function render() {
      var g1 = toGregorian(viewY, viewM, 1);
      var first = new Date(g1.gy, g1.gm - 1, g1.gd);
      // شنبه‌محور: getDay() یک‌شنبه=۰ … شنبه=۶ → فاصله تا شنبه
      var offset = (first.getDay() + 1) % 7;
      var len = jMonthLength(viewY, viewM);
      var todayJ = toJalaali(new Date());
      var selJ = toJalaali(cur);
      var html = '<div class="jp-head"><button type="button" class="jp-nav" data-nav="1">‹</button>' +
        '<b>' + JMONTHS[viewM - 1] + ' ' + faNum(viewY) + '</b>' +
        '<button type="button" class="jp-nav" data-nav="-1">›</button></div>';
      html += '<div class="jp-grid jp-wd">' + JDAYS.map(function (d) { return '<span>' + d.slice(0, 3) + '</span>'; }).join('') + '</div>';
      html += '<div class="jp-grid">';
      for (var i = 0; i < offset; i++) html += '<span></span>';
      for (var d2 = 1; d2 <= len; d2++) {
        var cls = 'jp-d';
        if (viewY === todayJ.jy && viewM === todayJ.jm && d2 === todayJ.jd) cls += ' jp-today';
        if (viewY === selJ.jy && viewM === selJ.jm && d2 === selJ.jd) cls += ' jp-sel';
        html += '<button type="button" class="' + cls + '" data-d="' + d2 + '">' + faNum(d2) + '</button>';
      }
      html += '</div>';
      if (withTime) {
        html += '<div class="jp-time"><label>ساعت</label>' +
          '<input type="number" min="0" max="23" value="' + hh + '" class="jp-h">' +
          '<label>دقیقه</label>' +
          '<input type="number" min="0" max="59" step="5" value="' + mm + '" class="jp-m"></div>';
      }
      html += '<div class="jp-foot"><button type="button" class="jp-ok">تأیید</button>' +
        '<button type="button" class="jp-x">بستن</button></div>';
      pop.innerHTML = html;
    }

    function position() {
      var a = opts.anchor.getBoundingClientRect();
      pop.style.position = 'fixed';
      var top = a.bottom + 6;
      pop.style.top = Math.min(top, window.innerHeight - (withTime ? 380 : 330)) + 'px';
      var left = Math.min(a.left, window.innerWidth - 270);
      pop.style.left = Math.max(8, left) + 'px';
    }

    pop.addEventListener('click', function (e) {
      var t = e.target;
      if (t.dataset.nav) {
        viewM += +t.dataset.nav;
        if (viewM > 12) { viewM = 1; viewY++; }
        if (viewM < 1) { viewM = 12; viewY--; }
        render(); return;
      }
      if (t.dataset.d) {
        var g = toGregorian(viewY, viewM, +t.dataset.d);
        cur = new Date(g.gy, g.gm - 1, g.gd, hh, mm);
        render(); return;
      }
      if (t.classList.contains('jp-ok')) {
        if (withTime) {
          var hi = pop.querySelector('.jp-h'), mi = pop.querySelector('.jp-m');
          hh = Math.max(0, Math.min(23, +hi.value || 0));
          mm = Math.max(0, Math.min(59, +mi.value || 0));
        }
        var sj = toJalaali(cur);
        var gg = toGregorian(viewY, viewM, Math.min(sj.jd, jMonthLength(viewY, viewM)));
        cur = new Date(gg.gy, gg.gm - 1, gg.gd, hh, mm);
        close();
        if (opts.onPick) opts.onPick(new Date(cur));
        return;
      }
      if (t.classList.contains('jp-x')) close();
    });

    function close() { document.removeEventListener('mousedown', outside, true); pop.remove(); }
    function outside(e) { if (!pop.contains(e.target) && e.target !== opts.anchor) close(); }
    setTimeout(function () { document.addEventListener('mousedown', outside, true); }, 0);
    render(); position();
    return { close: close };
  }

  // استایل انتخابگر (یکبار تزریق می‌شود)
  function injectStyles() {
    if (document.getElementById('jpicker-css')) return;
    var st = document.createElement('style');
    st.id = 'jpicker-css';
    st.textContent =
      "@font-face{font-family:'Vazirmatn';src:url('assets/fonts/Vazirmatn-var.woff2') format('woff2-variations');font-weight:100 900;font-display:swap}" +
      '.jpicker{font-family:Vazirmatn,Vazir,Tahoma,sans-serif;background:#fff;border:1px solid #d7d7d2;border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.16);padding:10px;width:252px;z-index:9999;direction:rtl}' +
      '.jp-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px}.jp-head b{font-size:13.5px}' +
      '.jp-nav{border:1px solid #e5e5e0;background:#f7f7f4;border-radius:8px;width:28px;height:26px;cursor:pointer;font-size:14px}' +
      '.jp-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:2px}.jp-wd span{font-size:10px;color:#8a8a84;text-align:center;padding:2px 0}' +
      '.jp-d{border:none;background:transparent;border-radius:7px;font-family:inherit;font-size:12px;padding:5px 0;cursor:pointer;color:#222}' +
      '.jp-d:hover{background:#eef7f2}.jp-today{outline:1px solid #9fd4bd}.jp-sel{background:#059669;color:#fff}' +
      '.jp-time{display:flex;align-items:center;gap:6px;margin-top:8px}.jp-time label{font-size:11px;color:#666}.jp-time input{width:52px;border:1px solid #ddd;border-radius:8px;padding:4px 6px;font-family:inherit;font-size:12px;text-align:center}' +
      '.jp-foot{display:flex;gap:6px;margin-top:8px}.jp-ok{flex:1;background:#059669;color:#fff;border:none;border-radius:9px;padding:7px 0;font-family:inherit;font-size:12.5px;font-weight:700;cursor:pointer}.jp-x{flex:1;background:#f2f2ee;border:1px solid #e2e2dc;border-radius:9px;padding:7px 0;font-family:inherit;font-size:12.5px;cursor:pointer}';
    document.head.appendChild(st);
  }

  global.Jalali = {
    toJalaali: toJalaali, toGregorian: toGregorian, monthLength: jMonthLength,
    months: JMONTHS, days: JDAYS, faNum: faNum, pad2: pad2,
    format: formatJDate, parse: parseJInput, picker: function (o) { injectStyles(); return jalaliPicker(o); },
    injectStyles: injectStyles
  };
})(window);
