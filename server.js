const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const FILE = path.join(__dirname, 'data.json');

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function read() { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { return []; } }

function write(d) { fs.writeFileSync(FILE, JSON.stringify(d, null, 2)); }

// AI triage: priority + suggested team
function triage(type, text) {
    const x = (type + ' ' + text).toLowerCase();
    let sc = 0,
        team = 'Campus security';
    const C = ['unconscious', 'not breathing', 'fire', 'gun', 'weapon', 'knife', 'bleeding', 'heart', 'seizure', 'unresponsive', 'explosion', 'attack', 'fainted', 'suicide'];
    const H = ['injury', 'injured', 'fight', 'smoke', 'threat', 'harass', 'stalk', 'chest', 'fracture', 'trapped', 'missing'];
    C.forEach(k => { if (x.includes(k)) sc += 3; });
    H.forEach(k => { if (x.includes(k)) sc += 2; });
    if (/medical|heart|bleed|faint|seizure|breath|injur/.test(x)) team = 'Medical team';
    if (/fire|smoke|explosion/.test(x)) team = 'Fire response + Security';
    if (/gun|weapon|knife|attack|threat|fight|stalk|harass/.test(x)) team = 'Security + Police liaison';
    if (/mental|suicide/.test(x)) team = 'Counselling + Medical team';
    const p = sc >= 3 ? 'Critical' : sc >= 2 ? 'High' : sc >= 1 ? 'Medium' : 'Low';
    return { p, team };
}

// Saare incidents
app.get('/api/incidents', (req, res) => res.json(read()));

// Naya incident / SOS
app.post('/api/incidents', (req, res) => {
    const { type, loc, desc, who, sos } = req.body;
    if (!sos && (!desc || !loc)) return res.status(400).json({ error: 'Location and description required' });
    let r = triage(type || '', desc || '');
    if (sos) r = { p: 'Critical', team: 'Security + Medical team' };
    const inc = {
        id: Date.now(),
        type: type || 'SOS emergency',
        loc: loc || 'Location not given',
        desc: desc || 'SOS pressed – immediate help needed, possible danger',
        who: who || 'Student',
        t: Date.now(),
        p: r.p,
        team: r.team,
        s: 0
    };
    const d = read();
    d.unshift(inc);
    write(d);
    res.status(201).json(inc);
});

// Status aage badhao: Reported -> Dispatched -> Resolved
app.patch('/api/incidents/:id', (req, res) => {
    const d = read();
    const i = d.find(x => String(x.id) === req.params.id);
    if (!i) return res.status(404).json({ error: 'Not found' });
    if (i.s < 2) { i.s++; if (i.s === 1) i.td = Date.now(); }
    write(d);
    res.json(i);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('GuardianX running on http://localhost:' + PORT));