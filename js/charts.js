/* =========================================================
   Tiny SVG chart kit — line/area, vertical bars (grouped or
   stacked), horizontal bars, sparkline, heatmap.
   Marks: 2px lines, 4px rounded data-ends, 2px gaps, hover tooltips.
   ========================================================= */
const CH = {};           // id -> spec, filled by views, drawn by mountCharts()
let chSeq = 0;
const chart = (spec) => { const id = 'ch' + (++chSeq); CH[id] = spec; return `<div class="chart" id="${id}" style="height:${spec.h || 240}px"></div>`; };

function niceMax(v){ if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; }
const fmtNum = n => n >= 1e6 ? (n/1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M' : n >= 1e3 ? (n/1e3).toFixed(n >= 1e4 ? 0 : 1) + 'k' : String(Math.round(n * 10) / 10);
const escA = s => String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');

function tipHTML(title, rows){ return `<b>${title}</b>` + rows.map(([c, n, v]) => `<div class="r"><span>${c ? `<i style="background:${c}"></i>` : ''}${n}</span><em>${v}</em></div>`).join(''); }

function legendHTML(series){
  if (series.length < 2) return '';
  return `<div class="legend">${series.map(s => `<span><i class="${s.kind === 'line' ? 'line' : ''}" style="background:${s.color}"></i>${s.name}</span>`).join('')}</div>`;
}

/* rounded-top bar path (only the data-end is rounded) */
function barPath(x, y, w, h, r = 4, roundTop = true){
  if (h <= 0) return '';
  r = Math.min(r, w / 2, h);
  if (!roundTop) return `M${x},${y}h${w}v${h}h${-w}z`;
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}z`;
}
function hBarPath(x, y, w, h, r = 4){
  if (w <= 0) return '';
  r = Math.min(r, h / 2, w);
  return `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h - r}Q${x + w},${y + h} ${x + w - r},${y + h}H${x}z`;
}

function axes(W, Hh, pad, max, ticks, fmt){
  let g = '<g class="grid">', a = '<g class="axis">';
  for (let i = 0; i <= ticks; i++){
    const v = max * i / ticks, y = pad.t + (Hh - pad.t - pad.b) * (1 - i / ticks);
    g += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y}" y2="${y}"/>`;
    a += `<text x="${pad.l - 8}" y="${y + 4}" text-anchor="end">${fmt(v)}</text>`;
  }
  return g + '</g>' + a + '</g>';
}

function drawLine(el, s){
  const W = el.clientWidth, Hh = el.clientHeight, pad = { t:10, r:12, b:26, l:44 };
  const n = s.labels.length, fmt = s.fmt || fmtNum;
  const max = niceMax(Math.max(...s.series.flatMap(x => x.values)) * 1.05);
  const X = i => pad.l + (W - pad.l - pad.r) * (n === 1 ? .5 : i / (n - 1));
  const Y = v => pad.t + (Hh - pad.t - pad.b) * (1 - v / max);
  let out = axes(W, Hh, pad, max, 4, fmtNum);
  const every = Math.ceil(n / Math.max(2, Math.floor((W - 60) / 56)));
  out += '<g class="axis">' + s.labels.map((l, i) => i % every ? '' : `<text x="${X(i)}" y="${Hh - 6}" text-anchor="middle">${l}</text>`).join('') + '</g>';
  s.series.forEach((sr, k) => {
    const pts = sr.values.map((v, i) => `${X(i)},${Y(v)}`).join(' ');
    if (s.area && s.series.length === 1 || s.area === 'all'){
      const gid = el.id + 'g' + k;
      out += `<defs><linearGradient id="${gid}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${sr.color}" stop-opacity=".28"/><stop offset="1" stop-color="${sr.color}" stop-opacity="0"/></linearGradient></defs>`;
      out += `<polygon points="${X(0)},${Y(0)} ${pts} ${X(n - 1)},${Y(0)}" fill="url(#${gid})"/>`;
    }
    out += `<polyline points="${pts}" fill="none" stroke="${sr.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  });
  // hover columns: crosshair + dots + tooltip
  const cw = (W - pad.l - pad.r) / Math.max(1, n - 1);
  out += s.labels.map((l, i) => {
    const tip = tipHTML(s.tipTitle ? s.tipTitle(i) : l, s.series.map(sr => [sr.color, sr.name, fmt(sr.values[i])]));
    return `<g class="hcol" data-tip="${escA(tip)}"><rect x="${X(i) - cw / 2}" y="${pad.t}" width="${cw}" height="${Hh - pad.t - pad.b}" fill="transparent"/>
      <line class="xh" x1="${X(i)}" x2="${X(i)}" y1="${pad.t}" y2="${Hh - pad.b}" stroke="rgba(255,255,255,.35)" stroke-dasharray="3 3"/>
      ${s.series.map(sr => `<circle class="xh" cx="${X(i)}" cy="${Y(sr.values[i])}" r="4.5" fill="${sr.color}" stroke="var(--surface)" stroke-width="2"/>`).join('')}</g>`;
  }).join('');
  el.innerHTML = `<svg width="${W}" height="${Hh}">${out}</svg>`;
}

function drawBars(el, s){
  const W = el.clientWidth, Hh = el.clientHeight, pad = { t:10, r:8, b:26, l:44 };
  const n = s.labels.length, fmt = s.fmt || fmtNum, m = s.series.length;
  const totals = s.labels.map((_, i) => s.series.reduce((a, sr) => a + sr.values[i], 0));
  const max = niceMax((s.stacked ? Math.max(...totals) : Math.max(...s.series.flatMap(x => x.values))) * 1.05);
  const Y = v => (Hh - pad.t - pad.b) * (v / max);
  const band = (W - pad.l - pad.r) / n, inner = band * (s.stacked ? .56 : .72);
  let out = axes(W, Hh, pad, max, 4, fmtNum);
  const every = Math.ceil(n / Math.max(2, Math.floor((W - 60) / 44)));
  out += '<g class="axis">' + s.labels.map((l, i) => i % every ? '' : `<text x="${pad.l + band * (i + .5)}" y="${Hh - 6}" text-anchor="middle">${l}</text>`).join('') + '</g>';
  s.labels.forEach((l, i) => {
    const x0 = pad.l + band * i + (band - inner) / 2; let g = '';
    if (s.stacked){
      let acc = 0; const top = s.series.map((sr, k) => sr.values[i] > 0 ? k : -1).filter(k => k >= 0).pop();
      s.series.forEach((sr, k) => {
        const h = Y(sr.values[i]); if (h <= 0) return;
        const y = Hh - pad.b - acc - h;
        g += `<path d="${barPath(x0, y + (acc ? 0 : 0), inner, Math.max(0, h - (k === top ? 0 : 2)), 4, k === top)}" fill="${sr.color}"/>`;
        acc += h;
      });
    } else {
      const bw = (inner - 2 * (m - 1)) / m;
      s.series.forEach((sr, k) => { const h = Y(sr.values[i]); g += `<path d="${barPath(x0 + k * (bw + 2), Hh - pad.b - h, bw, h)}" fill="${sr.color}"/>`; });
    }
    const rows = s.series.map(sr => [sr.color, sr.name, fmt(sr.values[i])]);
    if (s.stacked && m > 1) rows.push(['', 'Total', fmt(totals[i])]);
    out += `<g class="hbar" data-tip="${escA(tipHTML(s.tipTitle ? s.tipTitle(i) : l, rows))}"><rect x="${pad.l + band * i}" y="${pad.t}" width="${band}" height="${Hh - pad.t - pad.b}" class="hov"/>${g}</g>`;
  });
  el.innerHTML = `<svg width="${W}" height="${Hh}">${out}</svg>`;
}

function drawHBars(el, s){
  const W = el.clientWidth, rowH = s.rowH || 30, labelW = s.labelW || 130, valW = 56;
  const Hh = s.items.length * rowH; el.style.height = Hh + 'px';
  const max = Math.max(...s.items.map(x => x[1])), fmt = s.fmt || fmtNum;
  const bw = W - labelW - valW;
  const out = s.items.map(([l, v], i) => {
    const y = i * rowH, w = Math.max(2, bw * v / max), c = s.colorOf ? s.colorOf(l, i) : s.color;
    return `<g class="hbar" data-tip="${escA(tipHTML(l, [[c, s.name || 'Value', fmt(v)]]))}"><rect x="0" y="${y}" width="${W}" height="${rowH}" class="hov"/>
      <text x="0" y="${y + rowH / 2 + 4}" fill="var(--t2)" font-size="12.5">${l}</text>
      <path d="${hBarPath(labelW, y + 7, w, rowH - 14)}" fill="${c}"/>
      <text x="${labelW + w + 8}" y="${y + rowH / 2 + 4}" fill="var(--t1)" font-size="12" font-weight="700">${fmt(v)}</text></g>`;
  }).join('');
  el.innerHTML = `<svg width="${W}" height="${Hh}">${out}</svg>`;
}

function sparkline(values, color, w = 96, h = 36){
  const max = Math.max(...values), min = Math.min(...values), n = values.length;
  const pts = values.map((v, i) => `${(w - 4) * i / (n - 1) + 2},${h - 4 - (h - 8) * (v - min) / ((max - min) || 1)}`).join(' ');
  const last = pts.split(' ').pop().split(',');
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${last[0]}" cy="${last[1]}" r="3" fill="${color}"/></svg>`;
}

function ringSVG(p, color = 'var(--good)', txt){
  const C = 2 * Math.PI * 18;
  return `<div class="ring"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="18" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="5"/><circle cx="22" cy="22" r="18" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${C * p} ${C}"/></svg><span>${txt ?? Math.round(p * 100) + '%'}</span></div>`;
}

/* sequential one-hue ramp (lime) — near-zero recedes into the dark surface */
function heatmap(rows, cols, data, { name = 'Requests' } = {}){
  const max = Math.max(...data.flat());
  const cell = (v, r, c) => { const t = v / max; const a = .08 + t * .92;
    return `<div class="c" style="background:rgba(149,177,39,${a.toFixed(2)})" data-tip="${escA(tipHTML(`${rows[r]} · ${fmtHour(cols[c])}`, [['', name, v]]))}"></div>`; };
  return `<div class="heat" style="grid-template-columns:40px repeat(${cols.length},1fr)">
    <span></span>${cols.map(h => `<span class="hl" style="justify-content:center">${h % 2 ? '' : fmtHour(h, true)}</span>`).join('')}
    ${rows.map((r, ri) => `<span class="hl">${r}</span>${data[ri].map((v, ci) => cell(v, ri, ci)).join('')}`).join('')}</div>
    <div style="display:flex;align-items:center;gap:8px;margin-top:12px;font-size:11.5px;color:var(--t3)">Fewer<div style="width:140px;height:8px;border-radius:4px;background:linear-gradient(90deg,rgba(149,177,39,.08),rgba(149,177,39,1))"></div>More</div>`;
}
const fmtHour = (h, short) => short ? (h % 12 || 12) + (h < 12 ? 'a' : 'p') : `${h % 12 || 12}:00 ${h < 12 ? 'AM' : 'PM'}`;

/* table view for any line/bar spec */
function chartTable(s){
  if (s.items) return `<table class="tbl"><thead><tr><th>${s.colLabel || 'Item'}</th><th class="num">${s.name || 'Value'}</th></tr></thead><tbody>${s.items.map(([l, v]) => `<tr><td>${l}</td><td class="num">${(s.fmt || fmtNum)(v)}</td></tr>`).join('')}</tbody></table>`;
  return `<table class="tbl"><thead><tr><th>${s.colLabel || 'Period'}</th>${s.series.map(x => `<th class="num">${x.name}</th>`).join('')}</tr></thead><tbody>${s.labels.map((l, i) => `<tr><td>${l}</td>${s.series.map(x => `<td class="num">${(s.fmt || fmtNum)(x.values[i])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

function mountCharts(){
  document.querySelectorAll('.chart[id^=ch]').forEach(el => {
    const s = CH[el.id]; if (!s || !el.isConnected) return;
    const draw = () => { if (!el.clientWidth) return; ({ line:drawLine, bars:drawBars, hbars:drawHBars })[s.type](el, s); };
    draw();
    if (!el._ro){ el._ro = new ResizeObserver(() => draw()); el._ro.observe(el); }
  });
}

/* shared tooltip for anything with data-tip */
(() => {
  const css = document.createElement('style');
  css.textContent = `.hcol .xh{opacity:0}.hcol:hover .xh{opacity:1}.hov{fill:transparent}.hbar:hover .hov{fill:rgba(255,255,255,.04)}.heat .c:hover{outline:2px solid #fff;outline-offset:-1px}.lot,.heat .c{cursor:default}`;
  document.head.appendChild(css);
  let tip;
  document.addEventListener('mousemove', e => {
    tip = tip || document.getElementById('tip');
    const t = e.target.closest?.('[data-tip]');
    if (!t){ tip.classList.remove('show'); return; }
    tip.innerHTML = t.getAttribute('data-tip');
    const r = tip.getBoundingClientRect();
    let x = e.clientX + 14, y = e.clientY + 14;
    if (x + r.width > innerWidth - 8) x = e.clientX - r.width - 14;
    if (y + r.height > innerHeight - 8) y = e.clientY - r.height - 14;
    tip.style.left = x + 'px'; tip.style.top = y + 'px'; tip.classList.add('show');
  });
})();
