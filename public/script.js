const $ = s => document.querySelector(s),
    $$ = s => [...document.querySelectorAll(s)];
const ST = ['Reported', 'Dispatched', 'Resolved'];
const TYPES = { 'Medical': '🩺', 'Fire': '🔥', 'Security threat': '🛡️', 'Harassment': '⚠️', 'Accident': '🚑', 'Mental health': '💙', 'Other': '❓' };
const PLACES = ['Main Gate', 'Library', 'Hostel', 'Cafeteria', 'Parking', 'Sports Ground', 'Labs', 'Admin Block'];
let D = [],
    seen = null,
    view = 'student',
    type = 'Medical',
    status = 'active',
    sound = true;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const time = t => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const ago = t => { const m = Math.max(0, Math.round((Date.now() - t) / 6e4)); return m < 1 ? 'just now' : m + ' min ago'; };

function toast(m, bad) { const e = document.createElement('div');
    e.className = 'toast' + (bad ? ' bad' : '');
    e.textContent = m;
    $('#toasts').appendChild(e);
    setTimeout(() => e.remove(), 3500); }

function beep() { if (!sound) return; try { const c = new(window.AudioContext || window.webkitAudioContext)(),
            o = c.createOscillator(),
            g = c.createGain();
        o.connect(g);
        g.connect(c.destination);
        o.frequency.value = 880;
        g.gain.value = .15;
        o.start();
        setTimeout(() => { o.stop();
            c.close(); }, 350); } catch (e) {} }

function say(t, ok) { const m = $('#msg');
    m.style.color = ok ? 'var(--lo)' : 'var(--cr)';
    m.textContent = t; }
async function load() {
    try {
        const r = await fetch('/api/incidents');
        D = await r.json();
        $('#live').classList.remove('off');
        const crit = D.filter(d => d.p === 'Critical' && d.s === 0).map(d => d.id);
        if (seen !== null && view === 'dashboard') { const n = crit.filter(i => !seen.includes(i)); if (n.length) { toast('🚨 ' + n.length + ' new critical incident', true);
                beep(); } }
        seen = crit;
        render();
    } catch (e) { $('#live').classList.add('off'); }
}
async function post(body) { const r = await fetch('/api/incidents', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw new Error('fail');
    await load(); }

function render() {
    const act = D.filter(d => d.s < 2),
        dd = D.filter(d => d.td);
    $('#s1').textContent = act.length;
    $('#s2').textContent = act.filter(d => d.p === 'Critical').length;
    $('#s3').textContent = D.filter(d => d.s === 2).length;
    $('#s4').textContent = dd.length ? Math.round(dd.reduce((a, d) => a + (d.td - d.t) / 6e4, 0) / dd.length) + ' min' : '–';
    const cnt = {};
    D.forEach(d => cnt[d.type] = (cnt[d.type] || 0) + 1);
    const max = Math.max(1, ...Object.values(cnt));
    $('#bars').innerHTML = Object.keys(cnt).length ? Object.entries(cnt).map(([k, v]) => `<div class="br"><span>${esc(k)}</span><i style="width:${v / max * 100}%"></i><b>${v}</b></div>`).join('') : '<p class="mu">No data yet.</p>';
    $('#map').innerHTML = PLACES.map(p => { const n = act.filter(d => d.loc.toLowerCase().includes(p.toLowerCase().split(' ')[0])).length; return `<div class="zone z${Math.min(n, 3)}"><b>${p}</b><small>${n} active</small></div>`; }).join('');
    $('#teams').innerHTML = ['Medical', 'Security', 'Fire', 'Counselling'].map(t => { const n = D.filter(d => d.s === 1 && d.team.includes(t)).length; return `<div class="ct"><span>${t} team</span><b style="color:var(--${n ? 'hi' : 'lo'})">${n ? 'Busy (' + n + ')' : 'Available'}</b></div>`; }).join('');
    const ev = [];
    D.forEach(d => { ev.push([d.t, '🆕 ' + d.type + ' reported at ' + d.loc]); if (d.td) ev.push([d.td, '🚑 ' + d.team + ' dispatched to ' + d.loc]); });
    ev.sort((a, b) => b[0] - a[0]);
    $('#feed').innerHTML = ev.slice(0, 8).map(e => `<div class="ct"><span>${esc(e[1])}</span><span class="mu">${time(e[0])}</span></div>`).join('');
    const crN = act.filter(d => d.p === 'Critical').length;
    $('#hs1').textContent = act.length;
    $('#hs2').textContent = crN;
    $('#hs3').textContent = D.filter(d => d.s === 2).length;
    $('#hs4').textContent = $('#s4').textContent;
    $('#hs5').textContent = ['Medical', 'Security', 'Fire', 'Counselling'].filter(t => !D.some(d => d.s === 1 && d.team.includes(t))).length + '/4';
    $('#banner').className = 'banner ' + (crN ? 'bad' : 'ok');
    $('#btxt').textContent = crN ? '⚠️ ' + crN + ' critical incident' + (crN > 1 ? 's' : '') + ' active. Responders are on it.' : '✅ All clear. No critical incidents right now.';
    $('#hfeed').innerHTML = $('#feed').innerHTML;
    $('#hzones').innerHTML = $('#map').innerHTML;
    const q = $('#search').value.toLowerCase(),
        pri = $('#pri').value,
        o = { Critical: 0, High: 1, Medium: 2, Low: 3 };
    const L = D.filter(d => (status === 'all' || (status === 'active' ? d.s < 2 : d.s === 2)) && (pri === 'all' || d.p === pri) && (d.desc + d.loc + d.type).toLowerCase().includes(q)).sort((a, b) => (a.s === 2) - (b.s === 2) || o[a.p] - o[b.p] || b.t - a.t);
    $('#list').innerHTML = L.length ? L.map(d => {
                const g = /GPS (-?\d+\.\d+),(-?\d+\.\d+)/.exec(d.loc);
                return `<div class="inc ${d.p}"><div class="row"><span><span class="tag ${d.p}">${d.p}</span> <b>${TYPES[d.type] || '🚨'} ${esc(d.type)}</b></span><span class="mu">${ago(d.t)}</span></div>
<div>${esc(d.desc)}</div>
<div class="mu">📍 ${esc(d.loc)} ${g ? `· <a target="_blank" rel="noopener" href="https://www.google.com/maps?q=${g[1]},${g[2]}">Open map</a>` : ''} · by ${esc(d.who)}</div>
<div class="mu">Suggested team: <b>${esc(d.team)}</b></div>
<div class="tl"><span>● Reported ${time(d.t)}</span>${d.td ? `<span>● Dispatched ${time(d.td)} (${Math.round((d.td - d.t) / 6e4)} min)</span>` : ''}${d.s === 2 ? '<span>● Resolved</span>' : ''}</div>
${d.s < 2 ? `<button class="sm" data-i="${d.id}">Mark ${ST[d.s + 1]}</button>` : ''}</div>`;
  }).join('') : '<p class="mu">No incidents match.</p>';
}
$('#types').innerHTML = Object.entries(TYPES).map(([k, v]) => `<button data-t="${k}" class="${k === type ? 'on' : ''}"><span>${v}</span>${k}</button>`).join('');
$('#types').onclick = e => { const b = e.target.closest('button'); if (!b) return; type = b.dataset.t; $$('#types button').forEach(x => x.classList.toggle('on', x === b)); };
$('#chips').innerHTML = PLACES.map(p => `<button>${p}</button>`).join('');
$('#chips').onclick = e => { if (e.target.tagName === 'BUTTON') $('#loc').value = e.target.textContent; };
$('#geo').onclick = () => {
  if (!navigator.geolocation) return say('GPS is not supported on this device.', false);
  navigator.geolocation.getCurrentPosition(p => { const v = 'GPS ' + p.coords.latitude.toFixed(5) + ',' + p.coords.longitude.toFixed(5); $('#loc').value = ($('#loc').value ? $('#loc').value + ' · ' : '') + v; say('Location added.', true); }, () => say('Could not get location. Please allow permission.', false));
};
$('#send').onclick = async () => {
  const d = $('#desc').value.trim(), l = $('#loc').value.trim();
  if (!d || !l) return say('Please add location and a short description.', false);
  try { await post({ type, loc: l, desc: d, who: $('#who').value }); say('✅ Reported. Responders have been alerted.', true); toast('Report sent'); $('#desc').value = ''; } catch (e) { say('Report failed, please try again.', false); }
};
$('#sos').onclick = async () => {
  try { await post({ sos: true, type: 'SOS emergency', loc: $('#loc').value.trim(), who: $('#who').value }); say('🚨 SOS sent. Stay safe, help is being dispatched.', true); toast('SOS sent!', true); } catch (e) { say('SOS failed, please call emergency numbers.', false); }
};
$('#list').onclick = async e => { const i = e.target.dataset.i; if (!i) return; await fetch('/api/incidents/' + i, { method: 'PATCH' }); load(); };
$('#tabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; status = b.dataset.s; $$('#tabs button').forEach(x => x.classList.toggle('on', x === b)); render(); };
$('#search').oninput = render; $('#pri').onchange = render;
const PAGES = ['home', 'report', 'dashboard', 'map', 'safety'];
function route() { const h = (location.hash || '#home').slice(1), p = PAGES.includes(h) ? h : 'home'; view = p; $$('[data-p]').forEach(s => s.hidden = s.dataset.p !== p); $$('#nav a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + p)); window.scrollTo(0, 0); }
window.addEventListener('hashchange', route); route();
setInterval(() => { $('#clock').textContent = new Date().toLocaleTimeString(); }, 1000);
$('#snd').onclick = () => { sound = !sound; $('#snd').classList.toggle('mute', !sound); };
$('#theme').onclick = () => { const r = document.documentElement; r.dataset.theme = r.dataset.theme === 'dark' ? 'light' : 'dark'; };
if (matchMedia('(prefers-color-scheme: dark)').matches) document.documentElement.dataset.theme = 'dark';
load(); setInterval(load, 5000);