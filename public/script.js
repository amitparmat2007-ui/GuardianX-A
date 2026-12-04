var S = ['Reported', 'Dispatched', 'Resolved'],
    f = 'active',
    D = [];
var s1 = document.getElementById('s1'),
    s2 = document.getElementById('s2'),
    s3 = document.getElementById('s3');
var list = document.getElementById('list'),
    msg = document.getElementById('msg');

function say(text, ok) {
    msg.style.color = ok ? 'var(--lo)' : 'var(--cr)';
    msg.textContent = text;
}

function ago(t) { var m = Math.max(0, Math.round((Date.now() - t) / 6e4)); return m < 1 ? 'just now' : m + ' min ago'; }

function esc(s) { return String(s).replace(/[&<>"]/g, function(c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

async function load() {
    try {
        var r = await fetch('/api/incidents');
        D = await r.json();
        render();
    } catch (e) { say('Server se connect nahi ho paya.', false); }
}

function render() {
    var act = D.filter(function(d) { return d.s < 2; });
    var cr = act.filter(function(d) { return d.p === 'Critical'; }).length;
    var dd = D.filter(function(d) { return d.td; });
    var av = dd.length ? Math.round(dd.reduce(function(a, d) { return a + (d.td - d.t) / 6e4; }, 0) / dd.length) + ' min' : '–';
    s1.textContent = act.length;
    s2.textContent = cr;
    s3.textContent = av;

    var o = { Critical: 0, High: 1, Medium: 2, Low: 3 };
    var L = (f === 'all' ? D : act).slice().sort(function(a, b) {
        return a.s === 2 ? 1 : b.s === 2 ? -1 : o[a.p] - o[b.p] || b.t - a.t;
    });
    list.innerHTML = L.length ? L.map(function(d) {
        return '<div class="inc"><div class="row"><span><span class="tag ' + d.p + '">' + d.p + '</span> <b>' + esc(d.type) + '</b></span><span class="mu">' + ago(d.t) + '</span></div>' +
            '<div>' + esc(d.desc) + '</div>' +
            '<div class="mu">📍 ' + esc(d.loc) + ' · by ' + esc(d.who) + ' · Suggested: ' + esc(d.team) + '</div>' +
            '<div class="mu">Status: <b>' + S[d.s] + '</b></div>' +
            (d.s < 2 ? '<button class="sm" data-i="' + d.id + '">Mark ' + S[d.s + 1] + '</button>' : '') + '</div>';
    }).join('') : '<p class="mu">No incidents.</p>';
}

async function post(body) {
    var r = await fetch('/api/incidents', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error('failed');
    await load();
}

document.getElementById('send').onclick = async function() {
    var d = document.getElementById('desc').value.trim(),
        l = document.getElementById('loc').value.trim();
    if (!d || !l) { say('Please add location and a short description.', false); return; }
    try {
        await post({ type: document.getElementById('type').value, loc: l, desc: d, who: document.getElementById('who').value });
        say('Reported. Responders have been alerted.', true);
        document.getElementById('desc').value = '';
    } catch (e) { say('Report nahi gayi, dobara try karo.', false); }
};

document.getElementById('sos').onclick = async function() {
    try {
        await post({ sos: true, type: 'SOS emergency', loc: document.getElementById('loc').value.trim(), who: document.getElementById('who').value });
        say('SOS sent. Stay safe; help is being dispatched.', true);
    } catch (e) { say('SOS nahi gaya, dobara try karo.', false); }
};

list.onclick = async function(e) {
    var i = e.target.getAttribute('data-i');
    if (!i) return;
    await fetch('/api/incidents/' + i, { method: 'PATCH' });
    load();
};

document.querySelectorAll('.tabs button').forEach(function(b) {
    b.onclick = function() {
        f = b.getAttribute('data-f');
        render();
    };
});

load();
setInterval(load, 5000); // har 5 second me naya data