/* =========================================================
   RCD Land Brooky — Web App logic
   ========================================================= */
const $ = s => document.querySelector(s);
const ic = (n, c = '') => `<svg class="i ${c}"><use href="#i-${n}"/></svg>`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const nice = d => `${MON[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
const peso = (n, dp = 0) => '₱' + Number(n).toLocaleString('en-PH', { minimumFractionDigits:dp, maximumFractionDigits:dp });
const pesoM = n => '₱' + n.toFixed(1) + 'M';
const wait = ms => new Promise(r => setTimeout(r, ms));
const sum = a => a.reduce((x, y) => x + y, 0);
const userName = () => [S.user.first, S.user.last].filter(Boolean).join(' ');
const initials = n => n.split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase();
const VALID_EMAIL = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const projOf = name => PROJECTS.find(p => p.name === name) || PROJECTS[0];
function ago(t){ const s = Math.round((Date.now() - t) / 1000); for (const [n, u] of [[86400*30,'mo'],[86400,'d'],[3600,'h'],[60,'m']]) if (s >= n) return Math.floor(s / n) + u + ' ago'; return 'just now'; }
function left(d){ const ms = d - Date.now(); if (ms <= 0) return ''; const dd = Math.floor(ms / D); return dd > 0 ? `${dd}d left` : `${Math.ceil(ms / H)}h left`; }
const chatTime = d => `${MON[d.getMonth()]} ${d.getDate()} · ${d.getHours() % 12 || 12}:${pad(d.getMinutes())} ${d.getHours() < 12 ? 'AM' : 'PM'}`;

/* ---------- feedback UI ---------- */
let toastT;
function toast(msg, long){ const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), long ? 4200 : 2400); }
const loading = on => $('#loading').classList.toggle('on', on);

const DLG = [];
function openDialog(html, { cls = '', dismissible = true } = {}){
  const w = document.createElement('div'); w.className = 'dlg-wrap';
  w.innerHTML = `<div class="dlg ${cls}" role="dialog" aria-modal="true">${html}</div>`;
  if (dismissible) w.addEventListener('mousedown', e => { if (e.target === w) closeDialog(); });
  $('#dialogs').appendChild(w); DLG.push(w); return w;
}
function closeDialog(){ DLG.pop()?.remove(); }
function closeAllDialogs(){ while (DLG.length) DLG.pop().remove(); }
function infoDialog({ img, title = '', text = '', btn = 'OK', onOk = 'closeDialog()' }){
  openDialog(`${img ? `<img class="ill" src="${A(img)}" alt="">` : ''}${title ? `<h3>${title}</h3>` : ''}<p>${text}</p><div class="acts"><button class="btn btn-primary" onclick="${onOk}">${btn}</button></div>`, { cls:'center' });
}
let CONFIRM;
function confirmDialog(title, text, yes, { yesLabel = 'Yes', noLabel = 'No', danger } = {}){
  CONFIRM = yes;
  openDialog(`<h3>${title}</h3>${text ? `<p>${text}</p>` : ''}<div class="acts"><button class="btn btn-ghost" onclick="closeDialog()">${noLabel}</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" onclick="CONFIRM()">${yesLabel}</button></div>`);
}
document.addEventListener('keydown', e => { if (e.key === 'Escape'){ if (DLG.length) closeDialog(); else closeDrawer(); $('#notif-pop').classList.remove('open'); } });

/* ---------- drawer ---------- */
function openDrawer(html){ const d = $('#drawer'); d.innerHTML = html; d.classList.add('open'); }
function closeDrawer(){ $('#drawer').classList.remove('open'); }

/* =========================================================
   AUTH
   ========================================================= */
let AUTH = { mode:'login', rg:null };
function renderAuth(){
  const p = $('#auth-panel');
  const logo = `<div class="auth-logo"><img src="${A('rcdlandlogo.png')}" alt="RCD Land, Inc."></div>`;
  const social = `<div class="or">or continue with</div><div class="social">
      <button class="btn btn-ghost" onclick="socialSignIn('Google')"><b style="color:#EA4335">G</b> Google</button>
      <button class="btn btn-ghost" onclick="socialSignIn('Facebook')"><b style="color:#4C8DF6">f</b> Facebook</button></div>`;
  if (AUTH.mode === 'login'){
    p.innerHTML = `<div class="auth-card">${logo}<h2>Welcome</h2><p class="sub">Sign in and get the latest information, reserve your unit, and share sales kits to your client.</p>
      <form onsubmit="event.preventDefault();doLogin()">
        <div class="field"><label for="li-email">Email</label><input class="input" id="li-email" type="email" value="${esc(S.user.email)}" autocomplete="username"></div>
        <div class="field"><label for="li-pw">Password</label><div class="pw"><input class="input" id="li-pw" type="password" value="password" autocomplete="current-password"><button type="button" class="icon-btn" onclick="pwToggle(this)" aria-label="Show password">${ic('eye','sm')}</button></div></div>
        <div class="ferr" id="li-err"></div>
        <div style="display:flex;justify-content:flex-end;margin:-4px 0 16px"><a onclick="resetPasswordDialog()">Forgot password?</a></div>
        <button class="btn btn-primary full" type="submit">LOGIN</button></form>
      ${social}<div class="auth-foot">Not yet registered? <a onclick="AUTH.mode='register';AUTH.rg={step:1,first:'',last:'',email:'',mobile:'',realty:'',position:'',pw:'',pw2:'',e:{}};renderAuth()"><b>Signup now</b></a></div></div>`;
  } else {
    const r = AUTH.rg, e = r.e;
    const f = (k, l, t = 'text', ex = '') => `<div class="field"><label>${l}</label><input class="input ${e[k] ? 'err' : ''}" type="${t}" value="${esc(r[k])}" oninput="AUTH.rg.${k}=this.value" ${ex}>${e[k] ? `<div class="ferr">${e[k]}</div>` : ''}</div>`;
    const sel = (k, l, opts) => `<div class="field"><label>${l}</label><select class="input ${e[k] ? 'err' : ''}" onchange="AUTH.rg.${k}=this.value"><option value="">Select ${l.toLowerCase()}</option>${opts.map(o => `<option ${r[k] === o ? 'selected' : ''}>${o}</option>`).join('')}</select>${e[k] ? `<div class="ferr">${e[k]}</div>` : ''}</div>`;
    p.innerHTML = `<div class="auth-card">${logo}<h2>Create account</h2><p class="sub">Step ${r.step} of 2 · ${r.step === 1 ? 'Personal details' : 'Realty & password'}</p>
      <div class="steps-dots"><i class="on"></i><i class="${r.step === 2 ? 'on' : ''}"></i></div>
      ${r.step === 1 ? `<div class="grid2">${f('first','First Name')}${f('last','Last Name')}</div>${f('email','Email','email')}${f('mobile','Mobile Number','tel','placeholder="09XX XXX XXXX"')}
        <button class="btn btn-primary full" onclick="regNext()">NEXT</button>${social}`
      : `${sel('realty','Realty',REALTY)}${sel('position','Position',POSITIONS)}${f('pw','Password','password')}${f('pw2','Confirm Password','password')}
        <div class="grid2"><button class="btn btn-ghost" onclick="AUTH.rg.step=1;renderAuth()">BACK</button><button class="btn btn-primary" onclick="regNext()">REGISTER</button></div>`}
      <div class="auth-foot">Already have an account? <a onclick="AUTH.mode='login';renderAuth()"><b>Login</b></a></div></div>`;
  }
}
function pwToggle(b){ const i = b.parentElement.querySelector('input'); const s = i.type === 'password'; i.type = s ? 'text' : 'password'; b.innerHTML = ic(s ? 'eyeoff' : 'eye', 'sm'); }
async function doLogin(){
  const em = $('#li-email').value.trim(), pw = $('#li-pw').value;
  if (!VALID_EMAIL(em)){ $('#li-err').textContent = 'Enter a valid email address'; return; }
  if (pw.length < 6){ $('#li-err').textContent = 'Password must be at least 6 characters'; return; }
  loading(true); await wait(800); loading(false);
  S.user.email = em; enterApp();
}
function regNext(){
  const r = AUTH.rg; r.e = {};
  if (r.step === 1){
    if (!r.first.trim()) r.e.first = 'Enter your first name';
    if (!r.last.trim()) r.e.last = 'Enter your last name';
    if (!VALID_EMAIL(r.email)) r.e.email = 'Enter a valid email';
    if (!/^09\d{9}$/.test(r.mobile.replace(/\s/g, ''))) r.e.mobile = 'Enter a valid mobile number (09XXXXXXXXX)';
    if (!Object.keys(r.e).length) r.step = 2;
    return renderAuth();
  }
  if (!r.realty) r.e.realty = 'Select your realty';
  if (!r.position) r.e.position = 'Select your position';
  if (r.pw.length < 6) r.e.pw = 'At least 6 characters';
  if (r.pw !== r.pw2) r.e.pw2 = 'Passwords do not match';
  if (Object.keys(r.e).length) return renderAuth();
  Object.assign(S.user, { first:r.first, last:r.last, email:r.email, mobile:r.mobile, realty:r.realty, position:r.position, verified:false });
  infoDialog({ img:'verified.png', title:'Account created', text:'A verification link has been sent to your email account.\nPlease verify to use Computation and Reservation.', onOk:'closeDialog();enterApp()' });
}
function socialSignIn(p){
  loading(true);
  setTimeout(() => { loading(false);
    openDialog(`<h3>Other Info</h3><p style="margin-bottom:16px">Signed in with ${p}. Complete your profile to continue.</p>
      <div class="field"><label>Realty</label><select class="input" id="oi-r">${REALTY.map(o => `<option ${S.user.realty === o ? 'selected' : ''}>${o}</option>`).join('')}</select></div>
      <div class="field"><label>Position</label><select class="input" id="oi-p">${POSITIONS.map(o => `<option ${S.user.position === o ? 'selected' : ''}>${o}</option>`).join('')}</select></div>
      <div class="field"><label>Mobile Number</label><input class="input" id="oi-m" value="${esc(S.user.mobile)}"></div>
      <div class="acts"><button class="btn btn-ghost" onclick="closeDialog()">Cancel</button><button class="btn btn-primary" onclick="S.user.realty=$('#oi-r').value;S.user.position=$('#oi-p').value;S.user.mobile=$('#oi-m').value;closeDialog();enterApp()">Continue</button></div>`);
  }, 700);
}
function resetPasswordDialog(){
  openDialog(`<h3>Reset Password</h3><p style="margin-bottom:14px">We'll email you a link to reset your password.</p>
    <div class="field"><label>Email</label><input class="input" id="rp" type="email" value="${esc($('#li-email')?.value || '')}"></div><div class="ferr" id="rp-err"></div>
    <div class="acts"><button class="btn btn-ghost" onclick="closeDialog()">Cancel</button><button class="btn btn-primary" onclick="if(!VALID_EMAIL($('#rp').value)){$('#rp-err').textContent='Enter a valid email';return;}closeDialog();toast('Password reset email sent.')">Send email</button></div>`);
}
function enterApp(){
  S.loggedIn = true; $('#auth').hidden = true; $('#app').hidden = false;
  renderShell();
  if (!location.hash || location.hash === '#/') location.hash = '#/overview'; else route();
  if (!S._welcomed){ S._welcomed = true; setTimeout(() => toast(`Welcome back, ${S.user.first}! You're viewing ${S.project}.`), 300); }
}
function logout(){
  confirmDialog('Do you want to log out?', '', () => { closeAllDialogs(); S.loggedIn = false; $('#app').hidden = true; $('#auth').hidden = false; AUTH.mode = 'login'; renderAuth(); history.replaceState(null, '', '#/'); toast('Logged out'); }, { danger:true, yesLabel:'Log out' });
}

/* =========================================================
   SHELL: sidebar, topbar, router
   ========================================================= */
const NAV = [
  { group:'Dashboards', items:[
    { id:'overview',  label:'Overview',         icon:'dash' },
    { id:'sales',     label:'Sales Analytics',  icon:'chart' },
    { id:'inventory', label:'Inventory',        icon:'apps' },
    { id:'insights',  label:'Brooky Insights',  icon:'trend' },
  ]},
  { group:'Workspace', items:[
    { id:'chat',         label:'Brooky Chat',   icon:'fb' },
    { id:'kit',          label:'Sales Kit',     icon:'folder' },
    { id:'computation',  label:'Computation',   icon:'calc', flag:'computation' },
    { id:'reservations', label:'Reservations',  icon:'event', flag:'reservation' },
  ]},
  { group:'Account', items:[
    { id:'notifications', label:'Notifications', icon:'bell', count:() => S.notifs.filter(n => !n.read).length },
    { id:'links',         label:'Links',         icon:'link', flag:'links' },
    { id:'profile',       label:'Profile',       icon:'person' },
    { id:'settings',      label:'Settings',      icon:'settings' },
  ]},
];
const ALL_NAV = NAV.flatMap(g => g.items.map(i => ({ ...i, group:g.group })));
let ROUTE = 'overview';

function renderShell(){
  const p = projOf(S.project);
  $('#sb-proj').textContent = p.name; $('#sb-proj-img').src = p.img;
  $('#sb-nav').innerHTML = NAV.map(g => `<div class="sb-group">${g.group}</div>${g.items.filter(i => !i.flag || S.flags[i.flag]).map(i => {
    const c = i.count?.() || 0;
    return `<a class="sb-link ${ROUTE === i.id || (ROUTE === 'reserve' && i.id === 'reservations') ? 'on' : ''}" href="#/${i.id}" title="${i.label}" onclick="toggleSidebar(false)">${ic(i.icon)}<span>${i.label}</span>${c ? `<b class="count">${c}</b><i class="dot show"></i>` : ''}${i.flag && !S.user.verified ? `<span class="lock">${ic('lock','sm')}</span>` : ''}</a>`;
  }).join('')}`).join('');
  $('#sb-user').innerHTML = `<div class="avatar">${S.user.photo ? `<img src="${S.user.photo}" alt="">` : initials(userName())}</div><div class="tx"><b>${esc(userName())}</b><small>${esc(S.user.position)} · ${esc(S.user.realty)}</small></div><button class="icon-btn" onclick="logout()" title="Log out" aria-label="Log out">${ic('exit','sm')}</button>`;
  const un = S.notifs.filter(n => !n.read).length; $('#tb-badge').textContent = un || '';
  $('#app').classList.toggle('offline', S.offline);
}
function toggleSidebar(force){
  const app = $('#app');
  if (innerWidth <= 980) app.classList.toggle('nav-open', force ?? !app.classList.contains('nav-open'));
  else if (force === undefined){ app.classList.toggle('collapsed'); setTimeout(mountCharts, 220); }
}
function pickProject(){
  openDialog(`<h3>Select Project</h3><p style="margin-bottom:14px">Choose the developer project you're selling.</p><div class="pick">${PROJECTS.map(p => `<button class="${p.name === S.project ? 'on' : ''}" onclick="setProject('${p.name}')"><img src="${p.img}" alt=""><span style="flex:1">${p.name}<br><small class="muted" style="font-weight:500">${p.loc}</small></span>${p.name === S.project ? ic('checkc') : ''}</button>`).join('')}</div>`);
}
function setProject(n){ S.project = n; closeDialog(); renderShell(); route(); toast(`Switched to ${n}`); }

function route(){
  if (!S.loggedIn) return;
  const id = (location.hash.replace(/^#\//, '') || 'overview').split('?')[0];
  const v = VIEWS[id] ? id : 'overview';
  const nav = ALL_NAV.find(n => n.id === v);
  if (nav?.flag && !S.flags[nav.flag]){ location.hash = '#/overview'; return; }
  if (VIEWS[v].guard && VIEWS[v].guard() === false){ if (ROUTE === v) ROUTE = 'overview'; history.replaceState(null, '', '#/' + ROUTE); return; }
  ROUTE = v; closeDrawer(); $('#notif-pop').classList.remove('open');
  $('#tb-crumb').textContent = VIEWS[v].crumb || nav?.group || '';
  $('#tb-title').textContent = VIEWS[v].title || nav?.label || '';
  for (const k in CH) delete CH[k];
  const view = $('#view'); view.innerHTML = VIEWS[v].html(); view.style.animation = 'none'; view.offsetHeight; view.style.animation = '';
  renderShell(); mountCharts(); VIEWS[v].after?.();
  document.title = `${VIEWS[v].title || nav?.label} · RCD Land Brooky`;
  if (!VIEWS[v].keepScroll) scrollTo(0, 0);
}
addEventListener('hashchange', route);
const refresh = () => route();

/* reusable bits */
const cardH = (t, p = '', tools = '') => `<div class="card-h"><div><h3>${t}</h3>${p ? `<p>${p}</p>` : ''}</div><span class="sp"></span><div class="card-tools">${tools}</div></div>`;
const tableToggle = id => `<button class="btn btn-ghost btn-sm" onclick="toggleTable(this,'${id}')">${ic('desc','sm')} Table</button>`;
const TABLES = {};
function chartCard(t, p, spec, { legend = true, extra = '' } = {}){
  const key = 'tb' + (++chSeq); TABLES[key] = spec;
  return `<div class="card">${cardH(t, p, extra + tableToggle(key))}${legend && spec.series ? legendHTML(spec.series) : ''}<div class="cbody">${chart(spec)}</div><div class="ctable" hidden><div class="tbl-wrap" style="margin-top:4px">${chartTable(spec)}</div></div></div>`;
}
function toggleTable(btn, key){ const c = btn.closest('.card'); const t = c.querySelector('.ctable'), b = c.querySelector('.cbody'); const show = t.hidden; t.hidden = !show; b.hidden = show; btn.classList.toggle('on', show); btn.innerHTML = show ? `${ic('chart','sm')} Chart` : `${ic('desc','sm')} Table`; if (!show) mountCharts(); }
function kpi(icon, label, val, { delta, foot = '', spark, sparkColor = 'var(--gold-hi)' } = {}){
  return `<div class="card kpi"><div class="lbl"><span class="ico">${ic(icon,'sm')}</span>${label}</div><div class="val">${val}</div>
    <div class="foot">${delta != null ? `<span class="delta ${delta >= 0 ? 'up' : 'down'}">${ic(delta >= 0 ? 'up' : 'down','sm')}${Math.abs(delta)}%</span>` : ''}${foot}</div>${spark ? sparkline(spark, sparkColor) : ''}</div>`;
}
const STATUS_CHIP = { 'Reserved':['info','clock'], 'Documents Submitted':['warn','desc'], 'Payment Verified':['good','wallet'], 'Contract Signed':['good','checkc'], 'Expired':['bad','alert'], 'Cancelled':['bad','xc'] };
const statusChip = s => { const [c, i] = STATUS_CHIP[s] || ['', 'info']; return `<span class="chip ${c}">${ic(i)}${s}</span>`; };
const INV_COLORS = { Available:'var(--good)', Reserved:'var(--warn)', Sold:'#5B7FA8', Hold:'#59625E' };

/* =========================================================
   VIEWS
   ========================================================= */
const VIEWS = {};

/* ---------- Overview ---------- */
VIEWS.overview = {
  html(){
    const p = S.project, inv = INVENTORY.filter(u => u.project === p);
    const avail = inv.filter(u => u.status === 'Available').length;
    const myActive = S.reservations.filter(r => !['Expired','Cancelled','Contract Signed'].includes(r.status)).length;
    const resAll = MONTHS.map((_, i) => sum(PROJECTS.map(x => SALES.reservations[x.name][i])));
    const valAll = MONTHS.map((_, i) => sum(PROJECTS.map(x => SALES.value[x.name][i])));
    const ytdVal = sum(valAll);
    const h = new Date().getHours(), greet = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    const stages = STATUSES.filter(s => s.step).map(s => [s.status_name, S.reservations.filter(r => r.status === s.status_name).length]);
    const expiring = S.reservations.filter(r => r.exp && r.exp > Date.now()).sort((a, b) => a.exp - b.exp);
    return `
    <div class="card hero-card" style="margin-bottom:18px"><div>
      <span class="eyebrow">${p}</span><h2>${greet}, ${esc(S.user.first)} 👋</h2>
      <p>Ask Brooky for the latest sales kit, run a computation or reserve a unit — all in one place.</p>
      <div class="quick">${['Price List','Brochure','Vicinity Map','Promos'].map(q => `<button class="chip chip-btn" onclick="askBrooky('${p} ${q.toLowerCase()}')">${ic('send','sm')}${q}</button>`).join('')}
        <button class="chip chip-btn" onclick="location.hash='#/computation'">${ic('calc','sm')}New computation</button>
        <button class="chip chip-btn" onclick="location.hash='#/reserve'">${ic('plus','sm')}Reserve a unit</button></div></div>
      <img class="bot" src="${A('bot.png')}" alt=""></div>

    <div class="row c4">
      ${kpi('event','My active reservations', myActive, { foot:`${S.reservations.length} total this year` })}
      ${kpi('apps','Units available', avail, { foot:`of ${inv.length} in ${p}`, delta:-4 })}
      ${kpi('wallet','Sales value YTD', pesoM(ytdVal), { delta:18, foot:'vs 2025', spark:valAll, sparkColor:'var(--s1)' })}
      ${kpi('fb','Brooky requests · 30d', sum(BROOKY.daily).toLocaleString(), { delta:12, foot:'vs prior 30d', spark:BROOKY.daily, sparkColor:'var(--s2)' })}
    </div>

    <div class="row c-2-1">
      ${chartCard('Reservations by month', 'All projects · 2026', { type:'line', h:260, labels:MONTHS, colLabel:'Month', series:PROJECTS.map(x => ({ name:x.name, color:x.color, values:SALES.reservations[x.name] })), area:'all' })}
      <div class="card">${cardH('My pipeline', 'Reservations by stage')}
        ${stages.map(([n, c]) => `<div style="display:flex;align-items:center;gap:10px;margin-bottom:12px"><span style="width:150px;font-size:13px;color:var(--t2)">${n}</span><div class="bar-in" style="flex:1;height:8px"><i style="width:${c / Math.max(1, S.reservations.length) * 100}%;background:var(--gold-hi)"></i></div><b style="width:18px;text-align:right">${c}</b></div>`).join('')}
        <div class="sect" style="margin-top:22px">Expiring soon</div>
        ${expiring.length ? expiring.map(r => `<div class="nitem" onclick="openReservation('${r.name}')"><div class="ico">${ic('clock','sm')}</div><div style="flex:1"><b>${r.name}</b><small>${r.unit}</small></div><span class="chip warn">${left(r.exp)}</span></div>`).join('') : '<p class="muted small">Nothing expiring.</p>'}
      </div>
    </div>

    <div class="row c-2-1">
      <div class="card">${cardH('Recent reservations', '', `<a class="btn btn-ghost btn-sm" href="#/reservations">View all ${ic('chev','sm')}</a>`)}
        <div class="tbl-wrap">${resTable(S.reservations.slice(0, 4), true)}</div></div>
      <div class="card">${cardH('Latest updates', '', `<a class="btn btn-ghost btn-sm" href="#/notifications">All</a>`)}
        ${S.notifs.slice(0, 3).map((n, i) => notifItem(n, i)).join('')}</div>
    </div>`;
  }
};

/* ---------- Sales analytics ---------- */
const SA = { proj:'All', metric:'reservations', period:12 };
VIEWS.sales = {
  html(){
    const projs = SA.proj === 'All' ? PROJECTS : [projOf(SA.proj)];
    const from = 12 - SA.period, labels = MONTHS.slice(from);
    const m = SA.metric, fmt = m === 'value' ? (v => pesoM(v)) : (v => String(Math.round(v)));
    const series = projs.map(p => ({ name:p.name, color:p.color, values:SALES[m][p.name].slice(from) }));
    const tot = k => sum(projs.flatMap(p => SALES[k][p.name].slice(from)));
    const res = tot('reservations'), val = tot('value'), inq = tot('inquiries');
    const funnel = [['Inquiries', inq], ['Site visits', Math.round(inq * .42)], ['Reservations', res], ['Contracts signed', Math.round(res * .71)]];
    return `
    <div class="filters">
      <select class="input" onchange="SA.proj=this.value;refresh()"><option ${SA.proj === 'All' ? 'selected' : ''}>All</option>${PROJECTS.map(p => `<option ${SA.proj === p.name ? 'selected' : ''}>${p.name}</option>`).join('')}</select>
      <div class="seg">${[['reservations','Reservations'],['value','Sales value'],['inquiries','Inquiries']].map(([k, l]) => `<button class="${SA.metric === k ? 'on' : ''}" onclick="SA.metric='${k}';refresh()">${l}</button>`).join('')}</div>
      <span class="grow"></span>
      <div class="seg">${[[3,'3M'],[6,'6M'],[12,'12M']].map(([k, l]) => `<button class="${SA.period === k ? 'on' : ''}" onclick="SA.period=${k};refresh()">${l}</button>`).join('')}</div>
      <button class="btn btn-ghost btn-sm" onclick="exportCSV()">${ic('dl','sm')} Export CSV</button>
    </div>
    <div class="row c4">
      ${kpi('event','Reservations', res, { delta:22, foot:`last ${SA.period} months` })}
      ${kpi('wallet','Sales value', pesoM(val), { delta:18, foot:'gross TCP' })}
      ${kpi('trend','Avg. ticket', pesoM(val / Math.max(1, res)), { delta:3, foot:'per reservation' })}
      ${kpi('users','Inquiry → reservation', (res / Math.max(1, inq) * 100).toFixed(1) + '%', { delta:-1, foot:`${inq.toLocaleString()} inquiries` })}
    </div>
    <div class="row">${chartCard(`${{reservations:'Reservations',value:'Sales value (₱M)',inquiries:'Inquiries'}[m]} by month`, projs.length > 1 ? 'Stacked by project' : projs[0].name, { type:'bars', stacked:true, h:280, labels, colLabel:'Month', fmt, series })}</div>
    <div class="row c3">
      ${chartCard('Payment scheme mix', 'Share of reservations', { type:'hbars', items:Object.entries(SCHEME_MIX), color:'var(--s2)', name:'Share', fmt:v => v + '%', colLabel:'Scheme', labelW:130 }, { legend:false })}
      ${chartCard('Sales funnel', `Last ${SA.period} months`, { type:'hbars', items:funnel, color:'var(--s1)', name:'Count', fmt:v => v.toLocaleString(), colLabel:'Stage', labelW:120 }, { legend:false })}
      <div class="card">${cardH('Model performance', 'Reservations by house model')}
        ${Object.keys(MODELS).map((md, i) => { const n = [38, 14, 19, 11][i]; return `<div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px"><span>${md}</span><b>${n}</b></div><div class="bar-in" style="margin-bottom:12px"><i style="width:${n / 38 * 100}%;background:var(--s4)"></i></div>`; }).join('')}</div>
    </div>
    <div class="card">${cardH('Agent leaderboard', 'Top sellers across RCD Land projects · 2026')}
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>#</th><th>Agent</th><th>Realty</th><th class="num">Reservations</th><th class="num">Sales value</th><th>Conversion</th></tr></thead><tbody>
      ${TEAM.map((t, i) => `<tr class="${t.name === userName() ? 'sel' : ''}"><td>${i + 1}</td><td><div style="display:flex;align-items:center;gap:10px"><div class="avatar" style="width:30px;height:30px;font-size:11px">${initials(t.name)}</div><b>${t.name}</b>${t.name === userName() ? '<span class="chip info">You</span>' : ''}</div></td><td class="muted">${t.realty}</td><td class="num">${t.res}</td><td class="num">${pesoM(t.value)}</td><td><div style="display:flex;align-items:center;gap:10px"><div class="bar-in" style="flex:1"><i style="width:${t.conv / .25 * 100}%"></i></div><span class="small">${Math.round(t.conv * 100)}%</span></div></td></tr>`).join('')}
      </tbody></table></div></div>`;
  }
};
function exportCSV(){
  const rows = [['Month', ...PROJECTS.flatMap(p => [`${p.name} reservations`, `${p.name} value (PHP M)`, `${p.name} inquiries`])]];
  MONTHS.forEach((m, i) => rows.push([m, ...PROJECTS.flatMap(p => [SALES.reservations[p.name][i], SALES.value[p.name][i], SALES.inquiries[p.name][i]])]));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map(r => r.join(',')).join('\n')], { type:'text/csv' })); a.download = 'rcd-sales-2026.csv'; a.click();
  toast('CSV exported');
}

/* ---------- Inventory ---------- */
const IV = { phase:'All', status:'All' };
VIEWS.inventory = {
  html(){
    const p = S.project, all = INVENTORY.filter(u => u.project === p);
    const phases = [...new Set(all.map(u => u.phase))];
    if (IV.phase !== 'All' && !phases.includes(IV.phase)) IV.phase = 'All';
    const inv = all.filter(u => IV.phase === 'All' || u.phase === IV.phase);
    const cnt = s => inv.filter(u => u.status === s).length;
    const sts = ['Available','Reserved','Sold','Hold'];
    const blocks = [...new Set(inv.map(u => `${u.phase} · ${u.block}`))];
    const byBlock = { type:'bars', stacked:true, h:250, labels:blocks.map(b => b.replace('Phase ', 'P').replace(' · Block ', '·B')), colLabel:'Block', tipTitle:i => blocks[i],
      series:sts.map(s => ({ name:s, color:INV_COLORS[s], values:blocks.map(b => inv.filter(u => `${u.phase} · ${u.block}` === b && u.status === s).length) })) };
    const shown = inv.filter(u => IV.status === 'All' || u.status === IV.status);
    return `
    <div class="filters">
      <div class="seg">${['All', ...phases].map(ph => `<button class="${IV.phase === ph ? 'on' : ''}" onclick="IV.phase='${ph}';refresh()">${ph === 'All' ? 'All phases' : ph}</button>`).join('')}</div>
      <span class="grow"></span><span class="muted small">${p} · ${projOf(p).loc}</span>
    </div>
    <div class="row c4">
      ${sts.map(s => kpi({ Available:'checkc', Reserved:'clock', Sold:'wallet', Hold:'lock' }[s], s, cnt(s), { foot:`${Math.round(cnt(s) / inv.length * 100)}% of ${inv.length} units` })).join('')}
    </div>
    <div class="card" style="margin-bottom:18px">${cardH('Sell-through', `${Math.round((cnt('Sold') + cnt('Reserved')) / inv.length * 100)}% of units reserved or sold`)}
      <div class="stackbar">${sts.map(s => `<i style="width:${cnt(s) / inv.length * 100}%;background:${INV_COLORS[s]}" data-tip="${escA(tipHTML(s, [[INV_COLORS[s], 'Units', cnt(s)]]))}"></i>`).join('')}</div>
      <div class="legend" style="margin:12px 0 0">${sts.map(s => `<span><i style="background:${INV_COLORS[s]}"></i>${s} · ${cnt(s)}</span>`).join('')}</div></div>
    <div class="row c-1-2">
      <div class="card">${cardH('Price list', 'Total contract price by model')}
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Model</th><th class="num">TCP</th><th class="num">Avail.</th></tr></thead><tbody>
        ${[...new Set(inv.map(u => u.model))].map(md => `<tr><td><b>${md}</b></td><td class="num">${peso(MODELS[md])}</td><td class="num">${inv.filter(u => u.model === md && u.status === 'Available').length}</td></tr>`).join('')}
        </tbody></table></div></div>
      ${chartCard('Units by block', 'Stacked by status', byBlock)}
    </div>
    <div class="card">${cardH('Lot map', 'Hover a lot for details · click an available lot to compute or reserve',
        `<div class="seg">${['All', ...sts].map(s => `<button class="${IV.status === s ? 'on' : ''}" onclick="IV.status='${s}';refresh()">${s}</button>`).join('')}</div>`)}
      ${blocks.map(b => { const lots = shown.filter(u => `${u.phase} · ${u.block}` === b); if (!lots.length) return '';
        return `<div class="blk"><h4>${b} <span class="muted small">${lots.filter(u => u.status === 'Available').length} available</span></h4><div class="lotgrid">${lots.map(u => `<button class="lot ${u.status}" onclick="lotClick('${u.phase}','${u.block}','${u.lot}')" data-tip="${escA(tipHTML(`${u.block} · ${u.lot}`, [['', 'Model', u.model], ['', 'TCP', peso(u.price)], [INV_COLORS[u.status], 'Status', u.status]]))}" aria-label="${u.block} ${u.lot} ${u.status}">${u.lot.replace('Lot ', '')}</button>`).join('')}</div></div>`; }).join('') || '<div class="empty">No lots match this filter.</div>'}
    </div>`;
  }
};
function lotClick(phase, block, lot){
  const u = INVENTORY.find(x => x.project === S.project && x.phase === phase && x.block === block && x.lot === lot);
  const sel = `{project:'${u.project}',phase:'${phase}',block:'${block}',lot:'${lot}',model:'${u.model}'}`;
  openDialog(`<h3>${block} · ${lot}</h3><p class="muted" style="margin-bottom:12px">${u.project} · ${phase}</p>
    <div class="ro"><div class="k">House Model</div><div class="v">${u.model}</div></div><div class="ro"><div class="k">Total Contract Price</div><div class="v">${peso(u.price)}</div></div>
    <div class="ro"><div class="k">Status</div><div class="v"><span class="chip" style="background:${INV_COLORS[u.status]};color:${u.status === 'Sold' || u.status === 'Hold' ? '#fff' : 'var(--ink)'}">${u.status}</span></div></div>
    <div class="acts">${u.status === 'Available' ? `<button class="btn btn-ghost" onclick="closeDialog();CP=newComp(${sel});location.hash='#/computation'">${ic('calc','sm')} Compute</button><button class="btn btn-primary" onclick="closeDialog();RF=newRf(${sel});location.hash='#/reserve'">${ic('plus','sm')} Reserve</button>` : `<button class="btn btn-primary" onclick="closeDialog()">OK</button>`}</div>`);
}

/* ---------- Brooky insights ---------- */
VIEWS.insights = {
  html(){
    const days = BROOKY.daily.map((_, i) => { const d = new Date(NOW - (29 - i) * D); return `${MON[d.getMonth()]} ${d.getDate()}`; });
    return `
    <div class="row c4">
      ${kpi('fb','Requests · 30d', sum(BROOKY.daily).toLocaleString(), { delta:12, spark:BROOKY.daily, sparkColor:'var(--s2)' })}
      ${kpi('checkc','Answered by Brooky', Math.round(BROOKY.resolved * 100) + '%', { delta:2, foot:'without human handoff' })}
      ${kpi('clock','Avg. reply time', BROOKY.avgReply + 's', { delta:8, foot:'faster than last month' })}
      ${kpi('desc','Top request', BROOKY.intents[0][0], { foot:`${BROOKY.intents[0][1]} requests` })}
    </div>
    <div class="row">${chartCard('Daily requests', 'Last 30 days · all projects', { type:'line', h:240, area:true, labels:days, colLabel:'Day', series:[{ name:'Requests', color:'var(--s2)', values:BROOKY.daily }] })}</div>
    <div class="row c2">
      ${chartCard('What agents ask for', 'Requests by intent · 30d', { type:'hbars', items:BROOKY.intents, color:'var(--s1)', name:'Requests', colLabel:'Intent', labelW:140 }, { legend:false })}
      <div class="card">${cardH('When agents are active', 'Requests by weekday and hour')}${heatmap(BROOKY.days, BROOKY.hours, BROOKY.heat)}</div>
    </div>`;
  }
};

/* ---------- Chat ---------- */
VIEWS.chat = {
  title:'Brooky Chat', keepScroll:true,
  html(){
    const p = S.project;
    return `<div class="chat-layout">
      <div class="card chat">
        <div class="chat-head"><img src="${A('brooky.png')}" alt=""><div style="flex:1"><b>${p} · Brooky</b><small>● Online · shared project room</small></div>
          <button class="btn btn-ghost btn-sm" onclick="pickProject()">${ic('business','sm')} Switch project</button></div>
        <div class="msgs" id="msgs"></div>
        <div class="composer">
          <select aria-label="Send to" onchange="S.recipient=this.value">${['Brooky','All'].map(o => `<option ${S.recipient === o ? 'selected' : ''}>${o}</option>`).join('')}</select>
          <input id="chat-in" placeholder="Type your message here…" autocomplete="off" onkeydown="if(event.key==='Enter')chatSend()">
          <button class="send" title="Send" aria-label="Send" onclick="chatSend()">${ic('send')}</button>
        </div>
      </div>
      <div class="chat-side">
        <div class="card" style="margin-bottom:18px">${cardH('Project Info', 'Ask Brooky for a sales kit')}
          <div class="side-list">${INTENTS.map((it, i) => `<button class="side-item" onclick="pickIntent(${i})"><span class="ico">${ic(it.icon,'sm')}</span>${it.name}</button>`).join('')}</div></div>
        <div class="card">${cardH('Tips')}<p class="muted small">Mention a project and what you need, e.g. <b style="color:var(--t1)">“RCD Royale Homes floor plan”</b>. Switch the recipient to <b style="color:var(--t1)">All</b> to message other agents without asking Brooky.</p></div>
      </div></div>`;
  },
  after(){ renderMsgs(); $('#chat-in').focus(); }
};
function fileTile(f, mi, i){
  const name = f.t === 'img' ? f.u.split('/').pop() : f.u;
  const inner = f.t === 'img' ? `<img src="${f.u}" alt="">` : `<div class="fi">${ic({ doc:'file', vid:'video', link:'link' }[f.t], 'lg')}</div>`;
  return `<button class="file" onclick="openFile(${mi},${i})">${inner}<div class="fn">${esc(name)}</div></button>`;
}
function openFile(mi, i){
  const f = S.rooms[S.project][mi].files[i];
  if (f.t === 'img') openDialog(`<img src="${f.u}" alt="" style="max-width:100%;border-radius:12px"><div class="acts"><button class="btn btn-ghost" onclick="toast('Download started')">${ic('dl','sm')} Download</button><button class="btn btn-ghost" onclick="shareFile()">${ic('share','sm')} Share</button><button class="btn btn-primary" onclick="closeDialog()">Close</button></div>`, { cls:'wide' });
  else toast({ doc:'Opens the document in a new tab', vid:'Plays the video', link:`Opens ${f.u}` }[f.t]);
}
function shareFile(){ navigator.clipboard?.writeText('https://brooky.io/s/' + Math.random().toString(36).slice(2, 8)).catch(() => {}); toast('Share link copied to clipboard'); }
function msgHTML(m, mi){
  const me = m.s === S.user.email, bot = m.s === 'Brooky';
  const av = bot ? `<div class="avatar" style="background:#fff"><img src="${A('brooky.png')}" alt=""></div>` : `<div class="avatar">${initials(m.n)}</div>`;
  const body = m.type === 'files' ? `<div class="bubble">${esc(m.cap)}<div class="files">${m.files.map((f, i) => fileTile(f, mi, i)).join('')}</div></div>` : `<div class="bubble">${esc(m.text)}</div>`;
  return `<div class="msg ${me ? 'me' : ''} ${bot ? 'bot' : ''}">${me ? '' : av}<div><div class="meta">${me ? '' : esc(m.n) + ' · '}${chatTime(m.t)}</div>${body}</div></div>`;
}
function renderMsgs(){
  const el = $('#msgs'); if (!el) return;
  const room = S.rooms[S.project] || [];
  el.innerHTML = room.map(msgHTML).join('') + (S.typing[S.project] ? `<div class="msg bot"><div class="avatar" style="background:#fff"><img src="${A('brooky.png')}" alt=""></div><div class="bubble typing"><i></i><i></i><i></i></div></div>` : '');
  el.scrollTop = el.scrollHeight;
}
function postMsg(room, msg){ (S.rooms[room] = S.rooms[room] || []).push({ t:new Date(), ...msg }); if (room === S.project) renderMsgs(); }
function chatSend(){
  const i = $('#chat-in'); const v = i.value.trim(); if (!v) return;
  if (S.offline){ toast('No Internet Connection'); return; }
  i.value = ''; postMsg(S.project, { s:S.user.email, n:userName(), type:'text', text:v });
  if (S.recipient === 'Brooky') brooky(S.project, v);
}
const SMALLTALK = [[/^(hi|hello|hey)|hello brooky/i,'Hello! I am Brooky, your real estate assistant. How can I help you today?'],[/thank/i,"You're welcome! Happy selling!"],[/how are you/i,"I'm doing great, thanks for asking!"],[/who are you|what are you/i,'I am Brooky, your Artificial Intelligent Real Estate Assistant.']];
async function brooky(room, text){
  S.typing[room] = true; renderMsgs(); await wait(1200);
  const t = text.toLowerCase(), flat = t.replace(/\s/g, '');
  const proj = PROJECTS.find(p => t.includes(p.name.toLowerCase()) || flat.includes(p.key));
  let intent = INTENTS.find(x => flat.includes(x.key) || t.includes(x.name.toLowerCase()));
  if (!intent && /price/.test(t)) intent = INTENTS[0]; if (!intent && /map|location/.test(t)) intent = INTENTS[2]; if (!intent && /floor/.test(t)) intent = INTENTS[3]; if (!intent && /promo/.test(t)) intent = INTENTS[5];
  S.typing[room] = false;
  if (proj){ const it = intent || INTENTS[1]; postMsg(room, { s:'Brooky', n:'Brooky', type:'files', files:FILES[it.key], cap:`@${userName()} ${proj.key} ${it.key}` }); }
  else { const st = SMALLTALK.find(([r]) => r.test(text)); postMsg(room, { s:'Brooky', n:'Brooky', type:'text', text:st ? st[1] : "Sorry, I didn't quite get that. Could you rephrase it? Tip: include a project name, e.g. “BF Townhomes brochure”." }); }
  renderMsgs();
}
function askBrooky(text){
  if (ROUTE !== 'chat') location.hash = '#/chat';
  setTimeout(() => { S.recipient = 'Brooky'; postMsg(S.project, { s:S.user.email, n:userName(), type:'text', text }); brooky(S.project, text); }, ROUTE === 'chat' ? 0 : 60);
}
function askFromSearch(inp){ const v = inp.value.trim(); if (!v) return; inp.value = ''; askBrooky(v); }
function pickIntent(i){
  const it = INTENTS[i];
  if (it.subs) return openDialog(`<h3>${it.name}</h3><p style="margin-bottom:12px">Choose a unit type.</p><div class="pick">${it.subs.map(s => `<button onclick="closeDialog();confirmKeyword('${S.project} ${it.key} ${s.key}')">${ic('apps')}${s.name}</button>`).join('')}</div>`);
  confirmKeyword(`${S.project} ${it.name.toLowerCase()}`);
}
function confirmKeyword(kw){ confirmDialog('Send Request to Brooky?', kw, () => { closeAllDialogs(); askBrooky(kw); }); }

/* ---------- Sales kit ---------- */
VIEWS.kit = {
  html(){
    const p = projOf(S.project);
    const thumb = k => { const f = FILES[k].find(x => x.t === 'img'); return f ? `<img src="${f.u}" alt="">` : ic('file','lg'); };
    return `<div class="filters"><span class="muted">Sales kit files for <b style="color:var(--t1)">${p.name}</b> — preview, share, or have Brooky send them to the project room.</span><span class="grow"></span><button class="btn btn-ghost btn-sm" onclick="pickProject()">${ic('business','sm')} Switch project</button></div>
    <div class="row c3">${INTENTS.map((it, i) => `<div class="card kit"><div class="thumb">${thumb(it.key)}</div>
      <div><h3>${it.name}</h3><p class="muted small">${FILES[it.key].length} file${FILES[it.key].length > 1 ? 's' : ''} · ${[...new Set(FILES[it.key].map(f => ({ img:'Image', doc:'PDF', vid:'Video', link:'Link' }[f.t])))].join(', ')}</p></div>
      <div class="acts"><button class="btn btn-ghost btn-sm" onclick="previewKit('${it.key}')">${ic('eye','sm')} Preview</button><button class="btn btn-ghost btn-sm" onclick="shareFile()">${ic('share','sm')} Share</button><span style="flex:1"></span><button class="btn btn-primary btn-sm" onclick="pickIntent(${i})">${ic('send','sm')} Ask Brooky</button></div></div>`).join('')}</div>`;
  }
};
function previewKit(k){
  const it = INTENTS.find(x => x.key === k);
  openDialog(`<h3>${it.name} · ${S.project}</h3><div class="files" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">${FILES[k].map(f => `<button class="file" onclick="${f.t === 'img' ? '' : `toast('Opens ${esc(f.u)}')`}">${f.t === 'img' ? `<img src="${f.u}" alt="">` : `<div class="fi">${ic({ doc:'file', vid:'video', link:'link' }[f.t], 'lg')}</div>`}<div class="fn">${esc(f.u.split('/').pop())}</div></button>`).join('')}</div><div class="acts"><button class="btn btn-primary" onclick="closeDialog()">Close</button></div>`, { cls:'wide' });
}

/* ---------- Computation ---------- */
const newSel = (pre = {}) => ({ project:S.project, phase:'', block:'', lot:'', model:'', ...pre });
const newComp = pre => ({ sel:newSel(pre), scheme:'', term:'', date:ymd(new Date()), bname:'', baddr:'', aname:userName(), showErr:false });
let CP = null;
function fieldOpts(sel, key){ return [...new Set(INVENTORY.filter(r => CKEYS.every(k => k === key || !sel[k] || r[k] === sel[k]) && (key === 'project' || r.project === sel.project)).map(r => r[key]))]; }
function cascadeHTML(ns, st){
  return `<div class="grid2">${CKEYS.map((k, idx) => {
    const prevDone = CKEYS.slice(0, idx).every(x => st.sel[x]);
    const opts = prevDone ? fieldOpts(st.sel, k) : [];
    const err = st.showErr && !st.sel[k];
    return `<div class="field"><label>${CLABEL[k]}</label><select class="input ${err ? 'err' : ''}" ${prevDone ? '' : 'disabled'} onchange="setSel('${ns}','${k}',this.value)"><option value="">${prevDone ? 'Select ' + CLABEL[k].toLowerCase() : '—'}</option>${opts.map(o => `<option ${st.sel[k] === o ? 'selected' : ''}>${o}</option>`).join('')}</select>${err ? `<div class="ferr">${CLABEL[k]} is required</div>` : ''}</div>`;
  }).join('')}</div>`;
}
function setSel(ns, k, v){
  const st = ns === 'CP' ? CP : RF; st.sel[k] = v;
  if (k === 'project' && v){ S.project = v; renderShell(); }   // keep the whole app on the chosen project
  CKEYS.slice(CKEYS.indexOf(k) + 1).forEach(x => st.sel[x] = '');
  // auto-pick model when only one option
  if (k === 'lot' && v){ const m = fieldOpts(st.sel, 'model'); if (m.length === 1) st.sel.model = m[0]; }
  if (ns === 'RF') RF.checked = false;
  refresh();
}
function schemeHTML(ns, st){
  const sc = SCHEMES.find(s => s.display_name === st.scheme);
  return `<div class="grid2"><div class="field"><label>Payment Scheme</label><select class="input ${st.showErr && !st.scheme ? 'err' : ''}" onchange="${ns}.scheme=this.value;${ns}.term='';refresh()"><option value="">Select scheme</option>${SCHEMES.map(s => `<option ${st.scheme === s.display_name ? 'selected' : ''}>${s.display_name}</option>`).join('')}</select>${st.showErr && !st.scheme ? '<div class="ferr">Payment Scheme is required</div>' : ''}</div>
    <div class="field"><label>Term</label><select class="input ${st.showErr && sc?.terms.length && !st.term ? 'err' : ''}" ${sc?.terms.length ? '' : 'disabled'} onchange="${ns}.term=this.value;refresh()"><option value="">${sc ? (sc.terms.length ? 'Select term' : 'No terms for this scheme') : 'Select scheme first'}</option>${(sc?.terms || []).map(t => `<option ${st.term === t.term ? 'selected' : ''}>${t.term}</option>`).join('')}</select></div></div>`;
}
function calc(st){
  const u = INVENTORY.find(r => CKEYS.every(k => r[k] === st.sel[k])); if (!u) return null;
  const sc = SCHEMES.find(s => s.display_name === st.scheme), tm = sc?.terms.find(t => t.term === st.term);
  const tcp = u.price, rf = 20000;
  if (!sc) return { tcp, rf };
  if (sc.intent === 'spotcash'){ const disc = tcp * .08; return { tcp, rf, disc, net:tcp - disc, due:tcp - disc - rf, label:'Spot cash (8% discount)' }; }
  const n = tm?.n || 12;
  if (sc.intent === 'deferred') return { tcp, rf, n, monthly:(tcp - rf) / n, label:`${n} equal monthly payments` };
  const dp = tcp * .2; return { tcp, rf, n, dp, monthly:(dp - rf) / n, loan:tcp - dp, amort:(tcp - dp) * (.065 / 12) / (1 - (1 + .065 / 12) ** -240), label:`20% DP over ${n} months · 80% bank loan` };
}
function compPreview(st){
  const c = calc(st);
  if (!c) return `<div class="empty"><img src="${A('empty.png')}" alt=""><div>Select a unit to see the estimate.</div></div>`;
  const r = (k, v, b) => `<div class="ro"><div class="k">${k}</div><div class="v" ${b ? 'style="color:var(--gold-hi);font-size:15px"' : ''}>${v}</div></div>`;
  return `${r('Unit', `${st.sel.block} · ${st.sel.lot}`)}${r('House Model', st.sel.model)}${r('Total Contract Price', peso(c.tcp))}${r('Reservation Fee', peso(c.rf))}
    ${c.label ? `<div class="sect" style="margin-top:16px">${c.label}</div>` : '<p class="muted small" style="margin-top:12px">Select a payment scheme to see the breakdown.</p>'}
    ${c.disc ? r('Discount', '− ' + peso(c.disc)) + r('Net Price', peso(c.net)) + r('Balance due in 30 days', peso(c.due), 1) : ''}
    ${c.dp ? r('Down Payment (20%)', peso(c.dp)) + r(`Monthly DP × ${c.n}`, peso(c.monthly), 1) + r('Loanable Amount', peso(c.loan)) + r('Est. bank amortization (20 yrs @ 6.5%)', peso(c.amort) + '/mo') : ''}
    ${c.monthly && !c.dp ? r(`Monthly × ${c.n}`, peso(c.monthly), 1) : ''}
    <p class="hint" style="margin-top:12px">Estimate only. The official computation PDF is generated by Brooky.</p>`;
}
const featureGuard = flag => () => {
  if (!S.user.verified){ infoDialog({ img:'verified.png', title:'Email not verified', text:'Please verify your email to use this feature.\nGo to Profile → Verify now.', btn:'Go to Profile', onOk:"closeDialog();location.hash='#/profile'" }); return false; }
  if (flag === 'reservation' && !S.sim.granted){ infoDialog({ img:'feature_not_available.png', title:'Feature not available', text:'You do not have access to Reservation yet. Please contact your admin.' }); return false; }
  return true;
};
VIEWS.computation = {
  guard:featureGuard('computation'),
  html(){
    if (!CP || CP.sel.project !== S.project) CP = newComp();
    return `<div class="row c-2-1">
      <div class="card">${cardH('Unit details', 'Project › Phase › Block › Lot › Model')}${cascadeHTML('CP', CP)}${schemeHTML('CP', CP)}
        <div class="field" style="max-width:50%"><label>Document Date</label><input class="input" type="date" value="${CP.date}" onchange="CP.date=this.value"></div>
        <div class="sect">Buyer's info</div><div class="grid2"><div class="field"><label>Full Name</label><input class="input" value="${esc(CP.bname)}" oninput="CP.bname=this.value"></div><div class="field"><label>Complete Address</label><input class="input" value="${esc(CP.baddr)}" oninput="CP.baddr=this.value"></div></div>
        <div class="sect">Agent's info</div><div class="field"><label>Full Name</label><input class="input" value="${esc(CP.aname)}" oninput="CP.aname=this.value"></div>
        <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:8px"><button class="btn btn-ghost" onclick="CP=newComp();refresh();toast('Cleared')">Clear</button><button class="btn btn-primary" onclick="compSubmit()">${ic('send','sm')} Generate computation</button></div>
      </div>
      <div class="card" style="align-self:start;position:sticky;top:90px">${cardH('Estimate', 'Updates as you fill the form')}${compPreview(CP)}</div></div>`;
  }
};
async function compSubmit(){
  const c = CP, sc = SCHEMES.find(s => s.display_name === c.scheme);
  if (!CKEYS.every(k => c.sel[k]) || !c.scheme || (sc.terms.length && !c.term)){ c.showErr = true; refresh(); toast('Please complete the unit details and payment scheme.'); return; }
  loading(true); toast("Hang in there while we prepare your request. Thank you!", true); await wait(1500); loading(false);
  const lines = `\nProject: "${c.sel.project}"\nPhase/Tower: "${c.sel.phase}"\nBlock/Floor: "${c.sel.block}"\nLot/Unit: "${c.sel.lot}"\nHouse Model: "${c.sel.model}"\nScheme: "${c.term || c.scheme}"`;
  const none = c.sel.lot === 'Lot 15';
  postMsg(c.sel.project, none ? { s:'Brooky', n:'Brooky', type:'text', text:`Hello @${userName()} - there is no available computation for this unit.${lines}` }
    : { s:'Brooky', n:'Brooky', type:'files', files:[{ u:'Computation.pdf', t:'doc' }, { u:A('rcdland-family.png'), t:'img' }], cap:`@${userName()} - Computation generated successfully.${lines}` });
  openDialog(`<img class="ill" src="${A(none ? 'warning.png' : 'check.png')}" alt=""><h3>${none ? 'No computation available' : 'Computation generated'}</h3><p>${none ? 'There is no available computation for this unit.' : 'Brooky sent the computation PDF to the project chat room.'}</p>
    <div class="acts"><button class="btn btn-ghost" onclick="closeDialog()">Stay here</button><button class="btn btn-primary" onclick="closeDialog();location.hash='#/chat'">Open chat</button></div>`, { cls:'center' });
}

/* ---------- Reservations ---------- */
const RV = { filter:'All', q:'' };
function resTable(list, compact){
  if (!list.length) return `<div class="empty"><img src="${A('empty.png')}" alt=""><div>No reservations found.</div></div>`;
  return `<table class="tbl"><thead><tr><th>Progress</th><th>Reservation</th>${compact ? '' : '<th>Buyer</th><th>Docs</th>'}<th>Status</th>${compact ? '' : '<th>Expiry</th><th>Updated</th>'}<th></th></tr></thead><tbody>
  ${list.map(r => `<tr class="click" onclick="openReservation('${r.name}')"><td>${ringSVG(r.pct, r.status === 'Expired' ? 'var(--bad)' : 'var(--good)')}</td>
    <td><div class="res-unit">${r.name}</div><div class="res-sub">${r.unit}</div></td>
    ${compact ? '' : `<td><b>${esc(r.buyer.filter(Boolean).join(' '))}</b><div class="res-sub">${nice(r.date)}</div></td><td><span class="chip ${r.req[0] === r.req[1] ? 'good' : ''}">${ic('file')}${r.req[0]}/${r.req[1]}</span></td>`}
    <td>${statusChip(r.status)}</td>
    ${compact ? '' : `<td>${r.exp && left(r.exp) ? `<span class="chip warn">${ic('clock')}${left(r.exp)}</span>` : '<span class="muted">—</span>'}</td><td class="muted small">${ago(r.mod)}</td>`}
    <td style="text-align:right">${ic('chev','sm')}</td></tr>`).join('')}</tbody></table>`;
}
VIEWS.reservations = {
  guard:featureGuard('reservation'),
  html(){
    const R = S.reservations;
    const groups = { All:() => true, Active:r => ['Reserved','Documents Submitted','Payment Verified'].includes(r.status), Completed:r => r.status === 'Contract Signed', Expired:r => ['Expired','Cancelled'].includes(r.status) };
    const q = RV.q.toLowerCase();
    const list = R.filter(groups[RV.filter]).filter(r => !q || [r.name, r.unit, r.buyer.join(' ')].join(' ').toLowerCase().includes(q));
    const docs = sum(R.map(r => r.req[0])), docsT = sum(R.map(r => r.req[1]));
    return `
    <div class="row c4">
      ${kpi('event','Total reservations', R.length, { foot:'this year' })}
      ${kpi('clock','Active', R.filter(groups.Active).length, { foot:`${R.filter(r => r.exp && r.exp > Date.now()).length} with expiry` })}
      ${kpi('checkc','Contracts signed', R.filter(groups.Completed).length, { foot:'completed' })}
      ${kpi('file','Documents', `${docs}/${docsT}`, { foot:`${Math.round(docs / docsT * 100)}% submitted` })}
    </div>
    <div class="card">
      <div class="filters" style="margin-bottom:14px">
        <div class="seg">${Object.keys(groups).map(k => `<button class="${RV.filter === k ? 'on' : ''}" onclick="RV.filter='${k}';refresh()">${k} · ${R.filter(groups[k]).length}</button>`).join('')}</div>
        <div class="tb-search" style="width:260px"><svg class="i sm"><use href="#i-search"/></svg><input placeholder="Search reservation, unit, buyer" value="${esc(RV.q)}" oninput="RV.q=this.value;clearTimeout(window._rq);window._rq=setTimeout(()=>{refresh();const i=document.querySelector('.view .tb-search input');i.focus();i.setSelectionRange(i.value.length,i.value.length)},250)"></div>
        <span class="grow"></span><a class="btn btn-primary" href="#/reserve">${ic('plus','sm')} Reserve</a>
      </div>
      <div class="tbl-wrap">${resTable(list)}</div></div>`;
  }
};
let DR_TAB = 'details';
function openReservation(name, tab){
  DR_TAB = tab || DR_TAB; const r = S.reservations.find(x => x.name === name); if (!r) return;
  const ro = (k, v) => `<div class="ro"><div class="k">${k}</div><div class="v">${esc(v || '—')}</div></div>`;
  const [bp, ph, bl, lt] = r.unit.split(' · ');
  let body = '';
  if (DR_TAB === 'details') body = `<div class="sect">Buyer details</div>${ro('Full Name', r.buyer.filter(Boolean).join(' '))}${ro('Email Address', r.buyer[0].toLowerCase() + '@mail.com')}${ro('Mobile Number', '+639171112222')}${ro('Date of Birth', '1990-05-14')}${ro('Residence Address', 'Sample address, Metro Manila')}
    <div class="sect">Agent details</div>${ro('Full Name', userName())}${ro('Email Address', S.user.email)}${ro('Mobile Number', S.user.mobile)}
    <div class="sect">Unit details</div>${ro('Project', bp)}${ro('Phase / Tower', ph)}${ro('Block / Floor', bl)}${ro('Lot / Unit', lt)}${ro('Total Contract Price', peso(r.price))}${ro('Payment Scheme', r.scheme)}${ro('Date of Reservation', nice(r.date))}`;
  if (DR_TAB === 'status') body = `<div class="tl">${STATUSES.map(s => {
      let dc = 'rgba(255,255,255,.2)', lc, col = 'var(--t3)', label = s.status_name;
      if (s.status_name === r.status && s.step === 0){ dc = 'var(--bad)'; col = 'var(--bad)'; if (r.exp) label += ` on ${nice(r.exp)}`; }
      else if (s.step && s.step <= r.step && r.step){ dc = 'var(--good)'; lc = 'var(--good)'; col = s.status_name === r.status ? 'var(--gold-hi)' : 'var(--t1)'; }
      return `<div class="tlr" style="${lc ? `--lc:${lc};` : ''}--dc:${dc}"><span class="d"></span><span style="color:${col};font-weight:700">${label}</span>${s.status_name === r.status ? '<span class="chip info" style="margin-left:auto">Current</span>' : ''}</div>`; }).join('')}</div>
    ${r.exp && left(r.exp) ? `<p class="small" style="margin-top:14px;color:var(--warn)">${ic('clock','sm')} Reservation expires ${nice(r.exp)} (${left(r.exp)}). Submit the remaining documents to avoid expiry.</p>` : ''}`;
  if (DR_TAB === 'docs'){ const grp = (t, l) => `<div class="sect">${t} · ${l.filter(d => d[1]).length}/${l.length}</div>${l.length ? l.map(([n, ok]) => `<div class="srow"><span style="color:${ok ? 'var(--good)' : 'var(--bad)'}">${ic(ok ? 'checkc' : 'xc')}</span><span class="tx">${n}<small>${ok ? 'Submitted' : 'Missing'}</small></span>${ok ? `<button class="btn btn-ghost btn-sm" onclick="toast('Opens the document')">${ic('link','sm')} Open</button>` : `<button class="btn btn-ghost btn-sm" onclick="uploadDoc('${r.name}','${n}')">${ic('up','sm')} Upload</button>`}</div>`).join('') : '<p class="muted small">None required.</p>'}`; body = grp('Required documents', r.docs.main) + grp('Other documents', r.docs.other); }
  if (DR_TAB === 'pay') body = r.pay ? `<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px"><span class="chip good">${ic('checkc')}${r.pay.status}</span><span style="flex:1"></span><button class="btn btn-ghost btn-sm" onclick="toast('Opens the payment slip')">${ic('link','sm')} Payment slip</button></div>${r.pay.rows.map(([k, v]) => ro(k, v)).join('')}` : `<div class="empty"><img src="${A('empty.png')}" alt=""><div>No Payment Data</div></div>`;
  openDrawer(`<div class="dr-head">${ringSVG(r.pct, r.status === 'Expired' ? 'var(--bad)' : 'var(--good)')}<h3>${r.name}<br><small class="muted" style="font-weight:500;font-size:12px">${r.unit}</small></h3><button class="icon-btn" onclick="closeDrawer()" aria-label="Close">${ic('close')}</button></div>
    <div class="dr-tabs">${[['details','Details'],['status','Status'],['docs','Documents'],['pay','Payments']].map(([k, l]) => `<button class="${DR_TAB === k ? 'on' : ''}" onclick="openReservation('${r.name}','${k}')">${l}</button>`).join('')}</div>
    <div class="dr-body">${body}</div>`);
}
function uploadDoc(name, doc){
  const r = S.reservations.find(x => x.name === name);
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*,.pdf';
  inp.onchange = () => { if (!inp.files[0]) return; [...r.docs.main, ...r.docs.other].forEach(d => { if (d[0] === doc) d[1] = 1; }); r.req[0] = r.docs.main.filter(d => d[1]).length; r.mod = new Date(); toast(`${doc} uploaded`); openReservation(name, 'docs'); if (ROUTE === 'reservations') refresh(); };
  inp.click();
}

/* ---------- Reserve wizard ---------- */
const RF_TITLES = ['Unit Details','Buyer Details','Agent Details','Preview','Agreement'];
const CC = { PH:['🇵🇭','+63',/^9\d{9}$/], US:['🇺🇸','+1',/^\d{10}$/], SG:['🇸🇬','+65',/^\d{8}$/], AE:['🇦🇪','+971',/^\d{9}$/] };
const newRf = pre => { const u = S.user; return { page:1, sel:newSel(pre), scheme:'', term:'', date:ymd(new Date()), checked:false, showErr:false, e:{},
  b:{ first:'', middle:'', last:'', email:'', cc:'PH', mobile:'', dob:'', addr:'' }, a:{ first:u.first, middle:u.middle, last:u.last, email:u.email, mobile:u.mobile, addr:u.address } }; };
let RF = null;
VIEWS.reserve = {
  title:'New Reservation', crumb:'Workspace › Reservations', guard:featureGuard('reservation'),
  html(){
    if (!RF || RF.sel.project !== S.project) RF = newRf();
    const f = RF, e = f.e, pg = f.page;
    const tf = (path, label, { type = 'text', err } = {}) => { const v = path.split('.').reduce((o, k) => o[k], f); return `<div class="field"><label>${label}</label><input class="input ${err ? 'err' : ''}" type="${type}" value="${esc(v)}" oninput="RF.${path}=this.value">${err ? `<div class="ferr">${err}</div>` : ''}</div>`; };
    const navBtns = `<div style="display:flex;gap:10px;justify-content:space-between;margin-top:18px">${pg > 1 ? `<button class="btn btn-ghost" onclick="RF.page--;refresh()">${ic('back','sm')} Previous</button>` : `<a class="btn btn-ghost" href="#/reservations">Cancel</a>`}<button class="btn btn-primary" onclick="rfNext()">Next ${ic('chev','sm')}</button></div>`;
    const ro = (k, v) => `<div class="ro"><div class="k">${k}</div><div class="v">${esc(v || '—')}</div></div>`;
    let body = '';
    if (pg === 1) body = `${cascadeHTML('RF', f)}${schemeHTML('RF', f)}<div class="field" style="max-width:50%"><label>Date of Reservation</label><input class="input" type="date" value="${f.date}" disabled></div>
      ${f.checked ? `<div class="chip good" style="height:32px;margin-top:4px">${ic('checkc')} Unit is available — you may proceed.</div>${navBtns}` : `<div style="display:flex;gap:10px;justify-content:space-between;margin-top:18px"><a class="btn btn-ghost" href="#/reservations">Cancel</a><button class="btn btn-primary" onclick="rfCheck()">${ic('search','sm')} Check availability</button></div>`}`;
    if (pg === 2){ const mob = f.b.mobile.replace(/\D/g, '').replace(/^0/, ''), ok = CC[f.b.cc][2].test(mob);
      body = `<div class="grid3">${tf('b.first', 'First Name', { err:e.first })}${tf('b.middle', 'Middle Name')}${tf('b.last', 'Last Name', { err:e.last })}</div>
      <div class="grid2">${tf('b.email', 'Email Address', { type:'email', err:e.email })}
        <div class="field"><label>Mobile Number <span style="color:${ok ? 'var(--good)' : 'var(--t3)'}">${ic(ok ? 'checkc' : 'alert', 'sm')}</span></label><div style="display:flex;gap:8px"><select class="input" style="width:120px" onchange="RF.b.cc=this.value;refresh()">${Object.entries(CC).map(([k, v]) => `<option value="${k}" ${f.b.cc === k ? 'selected' : ''}>${v[0]} ${v[1]}</option>`).join('')}</select><input class="input ${e.mobile ? 'err' : ''}" type="tel" value="${esc(f.b.mobile)}" oninput="RF.b.mobile=this.value"></div>${e.mobile ? `<div class="ferr">${e.mobile}</div>` : ''}</div></div>
      <div class="grid2"><div class="field"><label>Date of Birth</label><input class="input ${e.dob ? 'err' : ''}" type="date" max="${ymd(new Date())}" value="${f.b.dob}" onchange="RF.b.dob=this.value">${e.dob ? `<div class="ferr">${e.dob}</div>` : ''}</div>${tf('b.addr', 'Residence Address')}</div>${navBtns}`; }
    if (pg === 3) body = `<div class="grid3">${tf('a.first', 'First Name', { err:e.afirst })}${tf('a.middle', 'Middle Name')}${tf('a.last', 'Last Name', { err:e.alast })}</div><div class="grid2">${tf('a.email', 'Email Address', { type:'email', err:e.aemail })}${tf('a.mobile', 'Mobile Number', { type:'tel', err:e.amobile })}</div>${tf('a.addr', 'Residence Address')}${navBtns}`;
    if (pg === 4){ const u = INVENTORY.find(r => CKEYS.every(k => r[k] === f.sel[k]));
      body = `<div class="row c3" style="margin-bottom:0"><div><div class="sect">Buyer details</div>${ro('Name', [f.b.first, f.b.middle, f.b.last].filter(Boolean).join(' '))}${ro('Email', f.b.email)}${ro('Mobile', CC[f.b.cc][1] + f.b.mobile.replace(/^0/, ''))}${ro('Date of Birth', f.b.dob)}${ro('Address', f.b.addr)}</div>
      <div><div class="sect">Agent details</div>${ro('Name', [f.a.first, f.a.middle, f.a.last].filter(Boolean).join(' '))}${ro('Email', f.a.email)}${ro('Mobile', f.a.mobile)}${ro('Address', f.a.addr)}</div>
      <div><div class="sect">Unit details</div>${ro('Project', f.sel.project)}${ro('Phase / Tower', f.sel.phase)}${ro('Block / Floor', f.sel.block)}${ro('Lot / Unit', f.sel.lot)}${ro('House Model', f.sel.model)}${ro('TCP', u ? peso(u.price) : '')}${ro('Payment Scheme', f.term ? `${f.scheme} · ${f.term}` : f.scheme)}${ro('Date of Reservation', f.date)}</div></div>${navBtns}`; }
    if (pg === 5) body = `<div class="agree">By submitting this document constitutes a waiver by the prospective buyer of his/her right to transact the same with any other authorized sale agent/broker.</div>
      <div style="display:flex;gap:10px;justify-content:space-between;margin-top:18px"><button class="btn btn-ghost" onclick="RF.page--;refresh()">${ic('back','sm')} Previous</button><button class="btn btn-primary" onclick="rfSubmit()">${ic('send','sm')} Submit reservation</button></div>`;
    return `<div class="card" style="max-width:980px;margin:0 auto">
      <div class="wizard-steps">${RF_TITLES.map((t, i) => `<div class="${i + 1 === pg ? 'on' : i + 1 < pg ? 'done' : ''}"><i></i>${i + 1}. ${t}</div>`).join('')}</div>
      <h3 style="font-size:18px;margin-bottom:16px">${RF_TITLES[pg - 1]}</h3>${body}</div>`;
  }
};
async function rfCheck(){
  const f = RF, sc = SCHEMES.find(s => s.display_name === f.scheme);
  if (!CKEYS.every(k => f.sel[k]) || !f.scheme || (sc.terms.length && !f.term)){ f.showErr = true; refresh(); return; }
  loading(true); await wait(800); loading(false);
  const u = INVENTORY.find(r => CKEYS.every(k => r[k] === f.sel[k]));
  const ok = u && u.status === 'Available';
  if (ok){ f.checked = true; refresh(); }
  openDialog(`<img class="ill" src="${A(ok ? 'check.png' : 'warning.png')}" alt="" style="height:110px"><h3>${ok ? 'Unit is available' : 'Unit is not available'}</h3><p>${ok ? 'You may proceed with the reservation.' : `${f.sel.block} ${f.sel.lot} is already ${u ? u.status.toLowerCase() : 'taken'}.`}</p><div class="acts"><button class="btn btn-primary" onclick="closeDialog()">OK</button></div>`, { cls:'center' });
}
function rfNext(){
  const f = RF; f.e = {};
  if (f.page === 1 && !f.checked){ f.showErr = true; return refresh(); }
  if (f.page === 2){ const b = f.b;
    if (!b.first.trim()) f.e.first = 'First Name is required'; if (!b.last.trim()) f.e.last = 'Last Name is required';
    if (!b.email) f.e.email = 'Email Address is required'; else if (!VALID_EMAIL(b.email)) f.e.email = 'Enter Valid Email';
    if (!b.mobile) f.e.mobile = 'Mobile Number is required'; else if (!CC[b.cc][2].test(b.mobile.replace(/\D/g, '').replace(/^0/, ''))) f.e.mobile = 'Invalid Mobile Number';
    if (!b.dob) f.e.dob = 'Date of Birth is required'; }
  if (f.page === 3){ const a = f.a; if (!a.first) f.e.afirst = 'First Name is required'; if (!a.last) f.e.alast = 'Last Name is required'; if (!a.email) f.e.aemail = 'Email Address is required'; if (!a.mobile) f.e.amobile = 'Mobile Number is required'; }
  if (Object.keys(f.e).length) return refresh();
  f.page++; refresh();
}
async function rfSubmit(){
  const f = RF; loading(true); toast("Hang in there while we prepare your request. Thank you!", true); await wait(1500); loading(false);
  const u = INVENTORY.find(r => CKEYS.every(k => r[k] === f.sel[k])); if (u) u.status = 'Reserved';
  const n = 242 + S.reservations.length;
  S.reservations.unshift({ name:'RSV-2026-0' + n, unit:`${f.sel.project} · ${f.sel.phase} · ${f.sel.block} · ${f.sel.lot}`, project:f.sel.project, date:new Date(), buyer:[f.b.first, f.b.middle, f.b.last], req:[0, 5], status:'Reserved', step:1, pct:.25, exp:new Date(Date.now() + 7 * D), mod:new Date(), scheme:f.scheme, price:u?.price || 0,
    docs:{ main:[['Valid Government ID',0],['Reservation Agreement',0],['Proof of Billing',0],['Proof of Income',0],['TIN',0]], other:[] }, pay:null });
  S.notifs.unshift({ id:Date.now(), title:`Reservation RSV-2026-0${n} submitted`, body:`${f.sel.block} ${f.sel.lot} for ${f.b.first} ${f.b.last} is awaiting developer confirmation.`, images:[], t:Date.now(), read:false, icon:'event' });
  RF = null; location.hash = '#/reservations';
  setTimeout(() => infoDialog({ img:'request_submit.png', title:'Request submitted', text:'Your request has been submitted and a representative from the developer will process your request.\n\nYou will be notified within 24 hours.' }), 80);
}

/* ---------- Notifications ---------- */
const notifItem = (n, i) => `<div class="nitem ${n.read ? '' : 'unread'}" onclick="openNotif(${i})"><div class="ico">${ic(n.icon || 'bell','sm')}</div><div style="flex:1;min-width:0"><b>${esc(n.title)}</b><p>${esc(n.body)}</p><small>${ago(n.t)}</small></div></div>`;
VIEWS.notifications = {
  html(){
    return `<div class="card" style="max-width:860px">${cardH(`${S.notifs.filter(n => !n.read).length} unread`, '', `<button class="btn btn-ghost btn-sm" onclick="markAll()">${ic('check','sm')} Mark all as read</button>`)}
      ${S.notifs.length ? S.notifs.map(notifItem).join('') : `<div class="empty"><img src="${A('empty.png')}" alt=""><div>No notifications</div></div>`}</div>`;
  }
};
function openNotif(i){
  const n = S.notifs[i]; n.read = true; $('#notif-pop').classList.remove('open');
  openDialog(`<h3>${esc(n.title)}</h3><p class="muted small" style="margin-bottom:10px">${new Date(n.t).toLocaleString()}</p><p>${esc(n.body)}</p>${n.images.length ? `<div class="nimgs">${n.images.map(s => `<img src="${s}" alt="">`).join('')}</div>` : ''}<div class="acts"><button class="btn btn-primary" onclick="closeDialog()">OK</button></div>`);
  renderShell(); if (ROUTE === 'notifications' || ROUTE === 'overview') refresh();
}
function markAll(){ confirmDialog('Mark all notifications as read?', '', () => { closeDialog(); S.notifs.forEach(n => n.read = true); refresh(); }); }
function toggleNotifPop(){
  const p = $('#notif-pop'); const open = !p.classList.contains('open');
  p.innerHTML = `<div style="display:flex;align-items:center;padding:6px 8px 8px"><b style="flex:1">Notifications</b><a class="small" href="#/notifications">View all</a></div>${S.notifs.slice(0, 5).map(notifItem).join('')}`;
  p.classList.toggle('open', open);
}
document.addEventListener('click', e => { if (!e.target.closest('#notif-pop,.tb-bell')) $('#notif-pop')?.classList.remove('open'); });

/* ---------- Links ---------- */
VIEWS.links = {
  html(){
    return `<div class="row c2">${LINKS.map(g => `<div class="card">${cardH(g.group)}${g.links.map(l => `<button class="srow" onclick="${l.url ? `window.open('${l.url}','_blank','noopener')` : "toast('NO link available')"}"><span class="ico">${ic(g.icon,'sm')}</span><span class="tx">${l.title}<small>${l.url || 'No link available'}</small></span>${ic('launch','sm')}</button>`).join('')}</div>`).join('')}</div>`;
  }
};

/* ---------- Profile ---------- */
let PF = null;
VIEWS.profile = {
  html(){
    const u = S.user; PF = PF || { ...u };
    const f = (k, l, t = 'text', dis) => `<div class="field"><label>${l}</label><input class="input" type="${t}" value="${esc(PF[k])}" ${dis ? 'disabled' : ''} oninput="PF.${k}=this.value"></div>`;
    const sel = (k, l, o) => `<div class="field"><label>${l}</label><select class="input" onchange="PF.${k}=this.value">${o.map(x => `<option ${PF[k] === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>`;
    return `<div class="row c-1-2">
      <div class="card" style="align-self:start"><div class="profile-head"><div class="avatar">${PF.photo ? `<img src="${PF.photo}" alt="">` : initials(userName())}</div><div><h3 style="font-size:18px">${esc(userName())}</h3><p class="muted">${esc(u.position)} · ${esc(u.realty)}</p>
        <div style="margin-top:8px">${u.verified ? `<span class="chip good">${ic('checkc')}Email verified</span>` : `<span class="chip bad">${ic('alert')}Email not verified</span>`}</div></div></div>
        <div style="display:flex;gap:8px;margin-top:18px"><button class="btn btn-ghost btn-sm" onclick="pickAvatar()">${ic('cam','sm')} Change photo</button>${u.verified ? '' : `<button class="btn btn-primary btn-sm" onclick="verifyNow()">Verify now</button>`}</div>
        <div class="sect" style="margin-top:22px">This year</div>
        <div class="ro"><div class="k">Reservations</div><div class="v">${S.reservations.length}</div></div><div class="ro"><div class="k">Contracts signed</div><div class="v">${S.reservations.filter(r => r.status === 'Contract Signed').length}</div></div><div class="ro"><div class="k">Member since</div><div class="v">Dec 28, 2023</div></div></div>
      <div class="card">${cardH('Personal information')}
        <div class="grid3">${f('first','First Name')}${f('middle','Middle Name')}${f('last','Last Name')}</div>
        <div class="grid2">${f('email','Email','email',true)}${f('mobile','Mobile Number','tel')}</div>${f('address','Residence Address')}
        <div class="grid2">${sel('realty','Realty',REALTY)}${sel('position','Position',POSITIONS)}</div>
        <div style="display:flex;gap:10px;justify-content:flex-end"><button class="btn btn-ghost" onclick="PF=null;refresh()">Discard</button><button class="btn btn-primary" onclick="saveProfile()">Save changes</button></div></div></div>`;
  }
};
function pickAvatar(){ const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = () => { const fl = i.files[0]; if (!fl) return; const r = new FileReader(); r.onload = () => { PF.photo = r.result; refresh(); }; r.readAsDataURL(fl); }; i.click(); }
function saveProfile(){ if (!PF.first.trim() || !PF.last.trim()) return toast('First and last name are required'); Object.assign(S.user, PF); PF = null; renderShell(); refresh(); toast('Profile updated'); }
function verifyNow(){ infoDialog({ img:'request_submit.png', title:'Verification sent', text:'A verification link has been sent to your email account.\n\n(Prototype: your email is now marked as verified.)', onOk:'closeDialog();S.user.verified=true;PF=null;renderShell();refresh()' }); }

/* ---------- Settings ---------- */
VIEWS.settings = {
  html(){
    const sw = (path, on) => `<label class="switch"><input type="checkbox" ${on ? 'checked' : ''} onchange="${path}=this.checked;${path.startsWith('S.flags') || path === 'S.user.verified' ? 'renderShell();' : ''}"><span></span></label>`;
    const row = (icon, t, sub, right, on) => `<${on ? 'button' : 'div'} class="srow" ${on ? `onclick="${on}"` : ''}><span class="ico">${ic(icon,'sm')}</span><span class="tx">${t}${sub ? `<small>${sub}</small>` : ''}</span>${right ?? ic('chev','sm')}</${on ? 'button' : 'div'}>`;
    return `<div class="row c2">
      <div><div class="card" style="margin-bottom:18px">${cardH('Notifications')}
        ${row('bell','Push notifications','New files, reservation updates', sw('S.settings.push', S.settings.push))}
        ${row('mail','Email notifications','Daily summary of your reservations', sw('S.settings.email', S.settings.email))}
        ${row('music','Message sounds','Play a sound when Brooky replies', sw('S.settings.sounds', S.settings.sounds))}</div>
      <div class="card">${cardH('Support')}
        ${row('rate','Rate RCD Land Brooky','', undefined, 'rateDialog()')}
        ${row('fb','Send Feedback','', undefined, 'feedbackDialog()')}
        ${row('mshare','Facebook','facebook.com/brookyph', ic('launch','sm'), "toast('Opens facebook.com/brookyph')")}
        ${row('help','Help center','', ic('launch','sm'), "toast('Opens the Brooky support form')")}
        ${row('info','About','RCD Land Brooky · Web 1.0.0', undefined, 'aboutDialog()')}
        ${row('shield','Licenses','Open-source notices', undefined, 'licensesDialog()')}
        ${row('exit','Log out','', '', 'logout()')}</div></div>
      <div class="card" style="align-self:start">${cardH('Prototype controls', 'Simulate server & account states (sample data only)')}
        ${row('mail','Email verified','Unlocks Computation & Reservation', sw('S.user.verified', S.user.verified))}
        ${row('lock','Reservation access granted','Admin approval for reservations', sw('S.sim.granted', S.sim.granted))}
        ${row('calc','Feature: Computation','', sw('S.flags.computation', S.flags.computation))}
        ${row('event','Feature: Reservation','', sw('S.flags.reservation', S.flags.reservation))}
        ${row('link','Feature: Links','', sw('S.flags.links', S.flags.links))}
        ${row('alert','Internet disconnected','Shows the offline banner', `<label class="switch"><input type="checkbox" ${S.offline ? 'checked' : ''} onchange="S.offline=this.checked;renderShell()"><span></span></label>`)}
        <button class="btn btn-ghost full" style="margin-top:14px" onclick="location.hash='#/';location.reload()">↺ Reset prototype</button></div></div>`;
  }
};
let RATE = 0;
function rateDialog(){ RATE = 0; openDialog(`<h3>Rate RCD Land Brooky</h3><p>How's your experience so far?</p><div class="faces">${['😠','🙁','😐','🙂','😄'].map((f, i) => `<button onclick="RATE=${i + 1};document.querySelectorAll('.faces button').forEach((b,j)=>b.classList.toggle('on',j===${i}))">${f}</button>`).join('')}</div><div class="acts"><button class="btn btn-ghost" onclick="closeDialog()">Later</button><button class="btn btn-primary" onclick="if(!RATE)return toast('Please pick a rating.');closeDialog();RATE<5?feedbackDialog():toast('Thank you! Opens the app store page.')">Submit</button></div>`, { cls:'center' }); }
function feedbackDialog(){ openDialog(`<img class="ill" src="${A('feedback.png')}" alt="" style="height:100px"><h3>Send Feedback</h3><p style="margin-bottom:12px">Tell us what we can improve.</p><div class="field"><label>Category</label><select class="input" id="fb-c"><option>Suggestion</option><option>Bug report</option><option>Sales kit content</option><option>Other</option></select></div><div class="field"><label>Message</label><textarea class="input" id="fb-m" placeholder="Write your feedback…"></textarea></div><div class="acts"><button class="btn btn-ghost" onclick="closeDialog()">Cancel</button><button class="btn btn-primary" onclick="if(!$('#fb-m').value.trim())return toast('Please write your feedback.');closeDialog();toast('Thanks! Your feedback was sent.')">Send</button></div>`); }
function aboutDialog(){ openDialog(`<div style="display:flex;gap:14px;align-items:center;margin-bottom:12px"><img src="${A('brooky.png')}" alt="" style="width:56px;height:56px;border-radius:14px;background:#fff;padding:6px"><div><h3 style="margin:0">RCD Land Brooky</h3><p class="muted small">Web 1.0.0 · Powered by Brooky.io</p></div></div><p>Brooky is your AI real estate assistant for RCD Land projects — sales kits, computations and reservations in one place.</p><div class="acts"><button class="btn btn-primary" onclick="closeDialog()">OK</button></div>`); }
function licensesDialog(){ openDialog(`<h3>Licenses</h3><p class="small">Plus Jakarta Sans — SIL Open Font License 1.1\nIcons drawn in the style of Lucide — ISC License\nFirebase, Cloud Firestore — Apache 2.0 (mobile app)</p><div class="acts"><button class="btn btn-primary" onclick="closeDialog()">OK</button></div>`); }

/* =========================================================
   BOOT
   ========================================================= */
renderAuth();
