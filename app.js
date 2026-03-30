// ============================================
// PrüfungsWIKI - Frontend Logik
// ============================================
// Diese Datei wird von allen Unterseiten genutzt.
// Sie kommuniziert mit dem Server (server.js)
// ============================================

// Kategorie wird von der HTML-Seite gesetzt (z.B. "gp", "stk", "wus")
// via: <script> const CATEGORY = "gp"; </script>

let cardData = {};
let currentDetailId = null;

// --- Seite laden: Daten vom Server holen ---
async function loadData() {
    const res = await fetch('/api/' + CATEGORY);
    const data = await res.json();

    // Gesamt-Karte befüllen
    cardData['gesamt'] = {
        name: data.gesamt.name,
        description: data.gesamt.description,
        files: data.gesamt.files
    };
    renderGesamtCard();

    // Einzelne Themengebiete befüllen
    const grid = document.getElementById('themenGrid');
    // Alte Karten entfernen (außer dem "+"-Button)
    const addCard = grid.querySelector('.add-thema-card');
    grid.innerHTML = '';
    data.themen.forEach(thema => {
        cardData[thema.id] = {
            name: thema.name,
            description: thema.description,
            files: thema.files
        };
        const card = createThemaCard(thema.id, thema.name, thema.files);
        grid.appendChild(card);
    });
    grid.appendChild(addCard || createAddCard());
}

function createAddCard() {
    const div = document.createElement('div');
    div.className = 'add-thema-card';
    div.onclick = openThemaDialog;
    div.innerHTML = '<div class="plus-icon">+</div><span>Themengebiet hinzufügen</span>';
    return div;
}

// --- Gesamt-Karte rendern ---
function renderGesamtCard() {
    const container = document.getElementById('fileContainerGesamt');
    const data = cardData['gesamt'];
    if (data.files.length === 0) {
        container.innerHTML = '<div class="empty-state">Keine Dateien</div>';
    } else {
        container.innerHTML = '';
        data.files.forEach(f => {
            container.appendChild(createFileItem(f, 'gesamt'));
        });
    }
}

// --- Themengebiet-Karte als HTML erstellen ---
function createThemaCard(id, name, files) {
    const card = document.createElement('div');
    card.className = 'themen-card';
    card.setAttribute('data-card-id', id);

    const title = document.createElement('h4');
    title.textContent = name;
    title.onclick = () => openDetail(id);
    card.appendChild(title);

    const input = document.createElement('input');
    input.type = 'file';
    input.id = 'upload-' + id;
    input.multiple = true;
    input.style.display = 'none';
    input.onchange = () => handleUpload(input, id);
    card.appendChild(input);

    const btn = document.createElement('button');
    btn.className = 'upload-btn';
    btn.style.cssText = 'font-size: 0.85rem; padding: 8px 18px; margin-bottom: 12px;';
    btn.textContent = 'Datei hochladen';
    btn.onclick = () => input.click();
    card.appendChild(btn);

    const filesDiv = document.createElement('div');
    filesDiv.id = 'files-' + id;
    if (files.length === 0) {
        filesDiv.innerHTML = '<div class="empty-state">Keine Dateien</div>';
    } else {
        files.forEach(f => {
            filesDiv.appendChild(createFileItem(f, id));
        });
    }
    card.appendChild(filesDiv);

    return card;
}

// --- Einzelne Datei-Zeile erstellen ---
function createFileItem(fileInfo, targetId) {
    const item = document.createElement('div');
    item.className = 'file-item';
    item.innerHTML = `
        <span class="file-name">${fileInfo.name}</span>
        <span class="file-actions">
            <a href="${fileInfo.path}" target="_blank">Ansehen</a>
            <a href="${fileInfo.path}" download="${fileInfo.name}">Herunterladen</a>
            <button class="btn-delete" onclick="deleteFile(this, '${targetId}', '${fileInfo.path}')">&times;</button>
        </span>
    `;
    return item;
}

// --- Datei hochladen (an Server senden) ---
async function handleUpload(input, targetId) {
    for (const file of input.files) {
        const formData = new FormData();
        formData.append('file', file);

        const res = await fetch(`/api/${CATEGORY}/upload?target=${targetId}`, {
            method: 'POST',
            body: formData
        });
        const result = await res.json();

        if (result.success) {
            // Lokale Daten aktualisieren
            cardData[targetId].files.push(result.file);

            // UI aktualisieren
            const containerId = targetId === 'gesamt' ? 'fileContainerGesamt' : 'files-' + targetId;
            const container = document.getElementById(containerId);
            const empty = container.querySelector('.empty-state');
            if (empty) empty.remove();
            container.appendChild(createFileItem(result.file, targetId));
        }
    }
    input.value = '';
}

// --- Datei löschen ---
async function deleteFile(btn, targetId, filePath) {
    const res = await fetch(`/api/${CATEGORY}/file?target=${targetId}&path=${encodeURIComponent(filePath)}`, {
        method: 'DELETE'
    });
    const result = await res.json();

    if (result.success) {
        const item = btn.closest('.file-item');
        const container = item.parentElement;
        // Aus lokalen Daten entfernen
        cardData[targetId].files = cardData[targetId].files.filter(f => f.path !== filePath);
        item.remove();
        if (!container.querySelector('.file-item')) {
            container.innerHTML = '<div class="empty-state">Keine Dateien</div>';
        }
    }
}

// --- Tab wechseln ---
function switchTab(tab) {
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(tc => tc.classList.remove('active'));
    document.getElementById('tab-' + tab).classList.add('active');
    event.target.classList.add('active');
}

// --- Themengebiet erstellen ---
function openThemaDialog() {
    document.getElementById('themaOverlay').classList.add('active');
    document.getElementById('themaNameInput').focus();
}

function closeThemaDialog() {
    document.getElementById('themaOverlay').classList.remove('active');
    document.getElementById('themaNameInput').value = '';
}

async function addThema() {
    const name = document.getElementById('themaNameInput').value.trim();
    if (!name) return;

    const res = await fetch(`/api/${CATEGORY}/thema`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name })
    });
    const result = await res.json();

    if (result.success) {
        const thema = result.thema;
        cardData[thema.id] = { name: thema.name, description: '', files: [] };

        const grid = document.getElementById('themenGrid');
        const card = createThemaCard(thema.id, thema.name, []);
        grid.insertBefore(card, grid.lastElementChild);
        closeThemaDialog();
    }
}

// --- Detail Popup ---
function openDetail(id) {
    currentDetailId = id;
    const data = cardData[id];
    document.getElementById('detailTitle').textContent = data.name;
    document.getElementById('detailDescText').textContent = data.description || 'Keine Beschreibung vorhanden.';
    document.getElementById('detailDescView').style.display = '';
    document.getElementById('detailDescEdit').style.display = 'none';

    // Dateien ins Popup laden
    const detailList = document.getElementById('detailFileList');
    if (data.files.length === 0) {
        detailList.innerHTML = '<div class="empty-state">Keine Dateien</div>';
    } else {
        detailList.innerHTML = '';
        data.files.forEach(f => {
            detailList.appendChild(createFileItem(f, id));
        });
    }

    document.getElementById('detailOverlay').classList.add('active');
}

function closeDetail() {
    document.getElementById('detailOverlay').classList.remove('active');
    currentDetailId = null;
}

function editDescription() {
    document.getElementById('detailDescInput').value = cardData[currentDetailId].description || '';
    document.getElementById('detailDescView').style.display = 'none';
    document.getElementById('detailDescEdit').style.display = '';
    document.getElementById('detailDescInput').focus();
}

async function saveDescription() {
    const text = document.getElementById('detailDescInput').value.trim();

    const res = await fetch(`/api/${CATEGORY}/description?target=${currentDetailId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: text })
    });
    const result = await res.json();

    if (result.success) {
        cardData[currentDetailId].description = text;
        document.getElementById('detailDescText').textContent = text || 'Keine Beschreibung vorhanden.';
        document.getElementById('detailDescView').style.display = '';
        document.getElementById('detailDescEdit').style.display = 'none';
    }
}

function cancelEditDescription() {
    document.getElementById('detailDescView').style.display = '';
    document.getElementById('detailDescEdit').style.display = 'none';
}

async function deleteDescription() {
    const res = await fetch(`/api/${CATEGORY}/description?target=${currentDetailId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: '' })
    });
    const result = await res.json();

    if (result.success) {
        cardData[currentDetailId].description = '';
        document.getElementById('detailDescText').textContent = 'Keine Beschreibung vorhanden.';
    }
}

// --- Event Listener ---
document.addEventListener('DOMContentLoaded', () => {
    loadData();

    document.getElementById('detailOverlay').addEventListener('click', function (e) {
        if (e.target === this) closeDetail();
    });

    document.getElementById('themaNameInput').addEventListener('keydown', function (e) {
        if (e.key === 'Enter') addThema();
        if (e.key === 'Escape') closeThemaDialog();
    });
});
