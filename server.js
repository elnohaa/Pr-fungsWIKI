// ============================================
// PrüfungsWIKI - Backend Server
// ============================================
// Dieser Server macht 3 Dinge:
// 1. Stellt die HTML/CSS Dateien bereit (wie ein Webserver)
// 2. Nimmt Datei-Uploads entgegen und speichert sie
// 3. Verwaltet Themengebiete und Beschreibungen
// ============================================

const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;

// --- JSON-Body lesen können ---
app.use(express.json());

// --- Statische Dateien bereitstellen ---
// Das bedeutet: HTML, CSS, und Upload-Dateien werden direkt ausgeliefert
app.use(express.static(__dirname));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// --- Hilfsfunktionen für data.json ---
function readData() {
    return JSON.parse(fs.readFileSync(path.join(__dirname, 'data.json'), 'utf8'));
}

function writeData(data) {
    fs.writeFileSync(path.join(__dirname, 'data.json'), JSON.stringify(data, null, 2), 'utf8');
}

// --- Upload-Konfiguration ---
// Multer speichert hochgeladene Dateien in den richtigen Ordner
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const category = req.params.category; // gp, stk, oder wus
        const dir = path.join(__dirname, 'uploads', category);
        // Ordner erstellen falls er nicht existiert
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        cb(null, dir);
    },
    filename: function (req, file, cb) {
        // Originalnamen behalten, aber Duplikate vermeiden
        const uniqueName = Date.now() + '-' + file.originalname;
        cb(null, uniqueName);
    }
});

const upload = multer({ storage: storage });

// ============================================
// API-Endpunkte (die "Türen" zum Server)
// ============================================

// --- Alle Daten einer Kategorie laden ---
// GET /api/gp  → gibt alle Themen & Dateien für GP zurück
app.get('/api/:category', (req, res) => {
    const data = readData();
    const category = req.params.category;
    if (!data[category]) return res.status(404).json({ error: 'Kategorie nicht gefunden' });
    res.json(data[category]);
});

// --- Datei hochladen ---
// POST /api/gp/upload?target=gesamt
// POST /api/gp/upload?target=thema-1
app.post('/api/:category/upload', upload.single('file'), (req, res) => {
    const data = readData();
    const category = req.params.category;
    const target = req.query.target; // "gesamt" oder "thema-1", "thema-2" etc.

    const fileInfo = {
        name: req.file.originalname,
        path: '/uploads/' + category + '/' + req.file.filename,
        uploadedAt: new Date().toISOString()
    };

    if (target === 'gesamt') {
        data[category].gesamt.files.push(fileInfo);
    } else {
        // Themengebiet finden
        const thema = data[category].themen.find(t => t.id === target);
        if (!thema) return res.status(404).json({ error: 'Themengebiet nicht gefunden' });
        thema.files.push(fileInfo);
    }

    writeData(data);
    res.json({ success: true, file: fileInfo });
});

// --- Datei löschen ---
// DELETE /api/gp/file?target=gesamt&path=/uploads/gp/123-test.pdf
app.delete('/api/:category/file', (req, res) => {
    const data = readData();
    const category = req.params.category;
    const target = req.query.target;
    const filePath = req.query.path;

    let files;
    if (target === 'gesamt') {
        files = data[category].gesamt.files;
    } else {
        const thema = data[category].themen.find(t => t.id === target);
        if (!thema) return res.status(404).json({ error: 'Themengebiet nicht gefunden' });
        files = thema.files;
    }

    // Datei aus der Liste entfernen
    const index = files.findIndex(f => f.path === filePath);
    if (index === -1) return res.status(404).json({ error: 'Datei nicht gefunden' });
    files.splice(index, 1);

    // Datei vom Dateisystem löschen
    const fullPath = path.join(__dirname, filePath);
    if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);

    writeData(data);
    res.json({ success: true });
});

// --- Neues Themengebiet erstellen ---
// POST /api/gp/thema  mit Body: { "name": "Beschaffung" }
app.post('/api/:category/thema', (req, res) => {
    const data = readData();
    const category = req.params.category;
    const name = req.body.name;

    const id = 'thema-' + Date.now();
    const newThema = { id, name, description: '', files: [] };
    data[category].themen.push(newThema);

    writeData(data);
    res.json({ success: true, thema: newThema });
});

// --- Themengebiet löschen ---
// DELETE /api/gp/thema/thema-123
app.delete('/api/:category/thema/:id', (req, res) => {
    const data = readData();
    const category = req.params.category;
    const themaId = req.params.id;

    const index = data[category].themen.findIndex(t => t.id === themaId);
    if (index === -1) return res.status(404).json({ error: 'Themengebiet nicht gefunden' });

    // Alle Dateien des Themengebiets löschen
    data[category].themen[index].files.forEach(f => {
        const fullPath = path.join(__dirname, f.path);
        if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
    });

    data[category].themen.splice(index, 1);
    writeData(data);
    res.json({ success: true });
});

// --- Beschreibung speichern ---
// PUT /api/gp/description?target=gesamt  mit Body: { "description": "..." }
app.put('/api/:category/description', (req, res) => {
    const data = readData();
    const category = req.params.category;
    const target = req.query.target;
    const description = req.body.description;

    if (target === 'gesamt') {
        data[category].gesamt.description = description;
    } else {
        const thema = data[category].themen.find(t => t.id === target);
        if (!thema) return res.status(404).json({ error: 'Themengebiet nicht gefunden' });
        thema.description = description;
    }

    writeData(data);
    res.json({ success: true });
});

// ============================================
// Server starten
// ============================================
app.listen(PORT, () => {
    console.log('');
    console.log('========================================');
    console.log('  PrüfungsWIKI läuft!');
    console.log('  Öffne im Browser: http://localhost:' + PORT + '/index-v2.html');
    console.log('========================================');
    console.log('');
});
