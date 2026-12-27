const STORAGE_KEY = "notely-notes-v1";

const seedNotes = [
    { id: "1", title: "Morning routine", content: "Start the day with 20 minutes of quiet, review the calendar, and choose the three most important things to accomplish.", category: "personal", favorite: true, pinned: true, archived: false, trashed: false, updatedAt: "2026-12-27T08:30:00" },
    { id: "2", title: "Q4 launch checklist", content: "Finalize campaign assets, confirm pricing page updates, schedule stakeholder review, and prepare the launch email sequence.", category: "work", favorite: false, pinned: true, archived: false, trashed: false, updatedAt: "2026-12-26T16:10:00" },
    { id: "3", title: "App idea: field journal", content: "A simple mobile journal for recording small observations outdoors. Include voice notes, photos, weather, and a quiet map view.", category: "ideas", favorite: true, pinned: false, archived: false, trashed: false, updatedAt: "2026-12-25T19:45:00" },
    { id: "4", title: "Lisbon weekend", content: "Visit Alfama, ride tram 28 early, book a table in Bairro Alto, and find a vintage shop near Principe Real.", category: "travel", favorite: false, pinned: false, archived: false, trashed: false, updatedAt: "2026-12-24T11:20:00" },
    { id: "5", title: "Books to read", content: "The Creative Act — Rick Rubin\nBraiding Sweetgrass — Robin Wall Kimmerer\nTomorrow, and Tomorrow, and Tomorrow — Gabrielle Zevin", category: "personal", favorite: false, pinned: false, archived: false, trashed: false, updatedAt: "2026-12-23T14:00:00" },
    { id: "6", title: "Meeting debrief", content: "The team agreed to simplify the onboarding flow and reduce the number of required fields in the first session.", category: "work", favorite: false, pinned: false, archived: false, trashed: false, updatedAt: "2026-12-22T15:35:00" }
];

let notes = loadNotes();
let currentView = "all";
let currentCategory = "all";
let searchQuery = "";
let sortMode = "recent";
let activeId = null;
let draftPinned = false;

const notesGrid = document.getElementById("notesGrid");
const searchInput = document.getElementById("searchInput");
const editorOverlay = document.getElementById("editorOverlay");
const editorTitle = document.getElementById("editorTitle");
const editorContent = document.getElementById("editorContent");
const categorySelect = document.getElementById("categorySelect");
const pinBtn = document.getElementById("pinBtn");

function loadNotes() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
        return Array.isArray(saved) ? saved : seedNotes;
    } catch {
        return seedNotes;
    }
}

function saveNotes() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
}

function escapeHtml(value) {
    const div = document.createElement("div");
    div.textContent = value;
    return div.innerHTML;
}

function formatDate(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const sameDay = date.toDateString() === now.toDateString();
    if (sameDay) return "Today";
    const diff = Math.floor((now - date) / 86400000);
    if (diff === 1) return "Yesterday";
    return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function filteredNotes() {
    let result = notes.filter(note => {
        if (currentView === "trash") return note.trashed;
        if (note.trashed) return false;
        if (currentView === "favorites") return note.favorite;
        if (currentView === "archive") return note.archived;
        if (note.archived) return false;
        return true;
    });

    if (currentCategory !== "all") result = result.filter(note => note.category === currentCategory);
    if (searchQuery) {
        const query = searchQuery.toLowerCase();
        result = result.filter(note =>
            note.title.toLowerCase().includes(query) ||
            note.content.toLowerCase().includes(query) ||
            note.category.toLowerCase().includes(query)
        );
    }

    result.sort((a, b) => {
        if (sortMode === "title") return a.title.localeCompare(b.title);
        if (sortMode === "oldest") return new Date(a.updatedAt) - new Date(b.updatedAt);
        return new Date(b.updatedAt) - new Date(a.updatedAt);
    });

    if (sortMode === "recent") result.sort((a, b) => Number(b.pinned) - Number(a.pinned));
    return result;
}

function render() {
    const result = filteredNotes();
    document.getElementById("allCount").textContent = notes.filter(n => !n.trashed && !n.archived).length;

    if (!result.length) {
        notesGrid.innerHTML = `
            <div class="empty-state">
                <div><h2>No notes found</h2><p>Try another view or create a new note.</p></div>
            </div>`;
    } else {
        notesGrid.innerHTML = result.map(note => `
            <article class="note-card ${escapeHtml(note.category)}" data-id="${note.id}" tabindex="0">
                <div class="note-card-top">
                    <span class="category-tag">${escapeHtml(note.category)}</span>
                    ${note.pinned ? `<span class="pin-mark" title="Pinned"><svg viewBox="0 0 24 24"><path d="m14 4 6 6-3 1-4 4v5l-2-2-4-4-2-2h5l4-4z"/></svg></span>` : ""}
                </div>
                <div>
                    <h2>${escapeHtml(note.title || "Untitled note")}</h2>
                    <p>${escapeHtml(note.content || "Empty note")}</p>
                </div>
                <footer>Edited ${formatDate(note.updatedAt)}</footer>
            </article>
        `).join("");
    }

    renderCategories();
    document.querySelectorAll(".note-card").forEach(card => {
        card.addEventListener("click", () => openEditor(card.dataset.id));
        card.addEventListener("keydown", event => {
            if (event.key === "Enter") openEditor(card.dataset.id);
        });
    });
}

function renderCategories() {
    const categories = ["personal", "work", "ideas", "travel"];
    const categoryList = document.getElementById("categoryList");
    categoryList.innerHTML = categories.map(category => {
        const count = notes.filter(n => n.category === category && !n.trashed && !n.archived).length;
        return `
            <button class="category-link ${currentCategory === category ? "active" : ""}" data-category="${category}">
                <span class="category-dot ${category}"></span>
                <span>${category[0].toUpperCase() + category.slice(1)}</span>
                <span class="category-count">${count}</span>
            </button>`;
    }).join("");

    categoryList.querySelectorAll(".category-link").forEach(button => {
        button.addEventListener("click", () => {
            currentCategory = currentCategory === button.dataset.category ? "all" : button.dataset.category;
            document.querySelectorAll(".filter-chip").forEach(chip => {
                chip.classList.toggle("active", chip.dataset.filter === currentCategory);
            });
            render();
        });
    });
}

function openEditor(id = null) {
    activeId = id;
    const note = id ? notes.find(item => item.id === id) : null;
    editorTitle.value = note?.title || "";
    editorContent.value = note?.content || "";
    categorySelect.value = note?.category || "personal";
    draftPinned = note?.pinned || false;
    pinBtn.classList.toggle("active", draftPinned);
    document.getElementById("favoriteBtn").classList.toggle("active", Boolean(note?.favorite));
    editorOverlay.classList.add("open");
    editorOverlay.setAttribute("aria-hidden", "false");
    setTimeout(() => editorTitle.focus(), 200);
}

function closeEditor() {
    editorOverlay.classList.remove("open");
    editorOverlay.setAttribute("aria-hidden", "true");
    activeId = null;
}

function saveActiveNote() {
    const title = editorTitle.value.trim();
    const content = editorContent.value.trim();
    if (!title && !content) {
        closeEditor();
        return;
    }

    if (activeId) {
        const note = notes.find(item => item.id === activeId);
        Object.assign(note, {
            title: title || "Untitled note",
            content,
            category: categorySelect.value,
            pinned: draftPinned,
            favorite: document.getElementById("favoriteBtn").classList.contains("active"),
            updatedAt: new Date().toISOString()
        });
        showToast("Note updated");
    } else {
        notes.unshift({
            id: String(Date.now()),
            title: title || "Untitled note",
            content,
            category: categorySelect.value,
            favorite: false,
            pinned: draftPinned,
            archived: false,
            trashed: false,
            updatedAt: new Date().toISOString()
        });
        showToast("Note created");
    }
    saveNotes();
    closeEditor();
    render();
}

function showToast(message) {
    const toast = document.getElementById("toast");
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove("show"), 1800);
}

document.getElementById("newNoteBtn").addEventListener("click", () => openEditor());
document.getElementById("closeEditor").addEventListener("click", closeEditor);
document.getElementById("saveBtn").addEventListener("click", saveActiveNote);
editorOverlay.addEventListener("click", event => {
    if (event.target === editorOverlay) closeEditor();
});
pinBtn.addEventListener("click", () => {
    draftPinned = !draftPinned;
    pinBtn.classList.toggle("active", draftPinned);
});
document.getElementById("favoriteBtn").addEventListener("click", event => {
    event.currentTarget.classList.toggle("active");
});

document.getElementById("archiveBtn").addEventListener("click", () => {
    if (!activeId) return;
    const note = notes.find(item => item.id === activeId);
    note.archived = !note.archived;
    note.updatedAt = new Date().toISOString();
    saveNotes();
    closeEditor();
    render();
    showToast(note.archived ? "Note archived" : "Note restored");
});

document.getElementById("deleteBtn").addEventListener("click", () => {
    if (!activeId) return;
    const note = notes.find(item => item.id === activeId);
    note.trashed = !note.trashed;
    note.updatedAt = new Date().toISOString();
    saveNotes();
    closeEditor();
    render();
    showToast(note.trashed ? "Note moved to trash" : "Note restored");
});

searchInput.addEventListener("input", event => {
    searchQuery = event.target.value.trim();
    render();
});

document.querySelectorAll(".nav-item").forEach(item => {
    item.addEventListener("click", () => {
        currentView = item.dataset.view;
        currentCategory = "all";
        document.querySelectorAll(".nav-item").forEach(nav => nav.classList.remove("active"));
        item.classList.add("active");
        document.querySelectorAll(".filter-chip").forEach(chip => chip.classList.toggle("active", chip.dataset.filter === "all"));
        const titles = { all: "All Notes", favorites: "Favorites", archive: "Archive", trash: "Trash" };
        document.getElementById("viewTitle").textContent = titles[currentView];
        document.getElementById("viewEyebrow").textContent = currentView === "all" ? "Workspace" : "Library";
        document.getElementById("sidebar").classList.remove("open");
        render();
    });
});

document.querySelectorAll(".filter-chip").forEach(chip => {
    chip.addEventListener("click", () => {
        currentCategory = chip.dataset.filter;
        document.querySelectorAll(".filter-chip").forEach(button => button.classList.remove("active"));
        chip.classList.add("active");
        render();
    });
});

document.getElementById("gridViewBtn").addEventListener("click", () => {
    notesGrid.classList.remove("list-layout");
    document.getElementById("gridViewBtn").classList.add("active");
    document.getElementById("listViewBtn").classList.remove("active");
});
document.getElementById("listViewBtn").addEventListener("click", () => {
    notesGrid.classList.add("list-layout");
    document.getElementById("listViewBtn").classList.add("active");
    document.getElementById("gridViewBtn").classList.remove("active");
});

document.getElementById("sortBtn").addEventListener("click", () => {
    const modes = ["recent", "title", "oldest"];
    const labels = { recent: "Recent", title: "Title", oldest: "Oldest" };
    sortMode = modes[(modes.indexOf(sortMode) + 1) % modes.length];
    document.getElementById("sortLabel").textContent = labels[sortMode];
    render();
});

document.getElementById("menuBtn").addEventListener("click", () => {
    document.getElementById("sidebar").classList.toggle("open");
});

document.addEventListener("keydown", event => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInput.focus();
    }
    if (event.key === "Escape") closeEditor();
});

render();
