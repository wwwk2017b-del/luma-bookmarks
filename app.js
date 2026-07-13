const STORAGE_KEY = "luma-bookmarks-v1";
const COLLECTION_KEY = "luma-collections-v1";

const defaultCollections = [
  { id: "design", name: "Design finds", color: "#b68bc7" },
  { id: "inspiration", name: "Inspiration", color: "#dc9eaa" },
  { id: "to-read", name: "To read", color: "#d5ab6d" },
  { id: "tools", name: "Useful tools", color: "#83a7b7" },
];

const defaultBookmarks = [
  { id: "b1", title: "The Gentle Manual", url: "https://thegentlemanual.com", collection: "inspiration", note: "A slow, beautiful read on living with more intention.", favorite: true, createdAt: "2026-06-22T10:00:00.000Z" },
  { id: "b2", title: "A Book Apart", url: "https://abookapart.com", collection: "to-read", note: "Thoughtful little books for people who make things on the web.", favorite: false, createdAt: "2026-06-20T10:00:00.000Z" },
  { id: "b3", title: "Muzli Inspiration", url: "https://muz.li", collection: "design", note: "A generous visual rabbit hole for fresh design references.", favorite: true, createdAt: "2026-06-17T10:00:00.000Z" },
  { id: "b4", title: "Are.na", url: "https://www.are.na", collection: "inspiration", note: "Save ideas slowly and let unexpected connections appear.", favorite: false, createdAt: "2026-06-12T10:00:00.000Z" },
  { id: "b5", title: "Notion", url: "https://www.notion.so", collection: "tools", note: "A flexible workspace for notes, projects, and all the in-between.", favorite: false, createdAt: "2026-06-09T10:00:00.000Z" },
  { id: "b6", title: "Sight Unseen", url: "https://www.sightunseen.com", collection: "design", note: "A lovely source for independent design and creative stories.", favorite: false, createdAt: "2026-06-04T10:00:00.000Z" },
];

let collections = getStored(COLLECTION_KEY, defaultCollections);
let bookmarks = getStored(STORAGE_KEY, defaultBookmarks);
let activeFilter = "all";
let searchTerm = "";
let newestFirst = true;
let compactView = false;

const grid = document.querySelector("#bookmarkGrid");
const emptyState = document.querySelector("#emptyState");
const searchInput = document.querySelector("#searchInput");
const bookmarkForm = document.querySelector("#bookmarkForm");
const modalBackdrop = document.querySelector("#modalBackdrop");
const collectionInput = document.querySelector("#collectionInput");
const toast = document.querySelector("#toast");
let toastTimeout;

function getStored(key, fallback) {
  try {
    const stored = JSON.parse(localStorage.getItem(key));
    return Array.isArray(stored) ? stored : fallback;
  } catch { return fallback; }
}

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(bookmarks));
  localStorage.setItem(COLLECTION_KEY, JSON.stringify(collections));
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>'"]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[char]);
}

function normalizeUrl(value) {
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

function getDomain(url) {
  try { return new URL(normalizeUrl(url)).hostname.replace(/^www\./, ""); }
  catch { return "saved link"; }
}

function titleFromUrl(url) {
  const domain = getDomain(url).split(".")[0];
  return domain.charAt(0).toUpperCase() + domain.slice(1);
}

function colorFromString(value) {
  const options = [
    ["#f1eafa", "#6d587f", "#c7abd8"], ["#f9e6ec", "#975d78", "#e0a8b8"], ["#e6f1f3", "#4b7380", "#97c0c8"], ["#f8eedc", "#8b6d42", "#e2c489"], ["#e9eddb", "#68774b", "#bdc795"],
  ];
  let hash = 0;
  for (let i = 0; i < value.length; i++) hash = value.charCodeAt(i) + ((hash << 5) - hash);
  return options[Math.abs(hash) % options.length];
}

function relativeDate(dateString) {
  const days = Math.max(0, Math.floor((Date.now() - new Date(dateString).getTime()) / 86400000));
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  if (days < 14) return "last week";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(dateString));
}

function selectedBookmarks() {
  const lowerSearch = searchTerm.toLowerCase();
  return bookmarks
    .filter(bookmark => {
      const matchesSearch = !lowerSearch || [bookmark.title, bookmark.url, bookmark.note].join(" ").toLowerCase().includes(lowerSearch);
      const matchesView = activeFilter === "all" ||
        (activeFilter === "favorites" && bookmark.favorite) ||
        (activeFilter === "recent" && (Date.now() - new Date(bookmark.createdAt)) < 1000 * 60 * 60 * 24 * 14) ||
        bookmark.collection === activeFilter;
      return matchesSearch && matchesView;
    })
    .sort((a, b) => newestFirst ? new Date(b.createdAt) - new Date(a.createdAt) : new Date(a.createdAt) - new Date(b.createdAt));
}

function renderCollections() {
  const list = document.querySelector("#collectionList");
  list.innerHTML = collections.map(collection => {
    const count = bookmarks.filter(bookmark => bookmark.collection === collection.id).length;
    return `<button class="collection-item ${activeFilter === collection.id ? "active" : ""}" data-filter="${escapeHtml(collection.id)}" type="button">
      <span class="collection-color" style="background:${collection.color}"></span>
      <span>${escapeHtml(collection.name)}</span><small>${count}</small>
    </button>`;
  }).join("");
  collectionInput.innerHTML = collections.map(collection => `<option value="${escapeHtml(collection.id)}">${escapeHtml(collection.name)}</option>`).join("");
}

function getViewName() {
  if (activeFilter === "all") return "All bookmarks";
  if (activeFilter === "favorites") return "Favorites";
  if (activeFilter === "recent") return "Recently added";
  return collections.find(collection => collection.id === activeFilter)?.name || "Bookmarks";
}

function renderBookmarks() {
  const visibleBookmarks = selectedBookmarks();
  const total = bookmarks.length;
  document.querySelector("#allCount").textContent = total;
  document.querySelector("#bookmarkTotal").textContent = total;
  document.querySelector("#visibleCount").textContent = visibleBookmarks.length;
  document.querySelector("#bookmarkHeading").childNodes[0].nodeValue = `${getViewName()} `;
  document.querySelector("#viewLabel").textContent = searchTerm ? "SEARCH RESULTS" : "YOUR SAVED PLACES";
  grid.classList.toggle("compact", compactView);
  grid.innerHTML = visibleBookmarks.map(cardTemplate).join("");
  emptyState.classList.toggle("hidden", visibleBookmarks.length > 0);
}

function cardTemplate(bookmark) {
  const collection = collections.find(item => item.id === bookmark.collection) || { name: "Unsorted", color: "#b69ac9" };
  const [background, ink, accent] = colorFromString(getDomain(bookmark.url));
  const letter = escapeHtml((bookmark.title || "L").trim().charAt(0).toUpperCase());
  return `<article class="bookmark-card" style="--symbol-bg:${background};--symbol-ink:${ink};--card-accent:${accent}">
    <div class="card-top">
      <span class="site-symbol" aria-hidden="true">${letter}</span>
      <div class="card-actions">
        <button class="card-action favorite ${bookmark.favorite ? "is-favorite" : ""}" data-action="favorite" data-id="${bookmark.id}" type="button" aria-label="${bookmark.favorite ? "Remove from" : "Add to"} favorites" title="Favorite"><span class="favorite-icon"></span></button>
        <button class="card-action" data-action="delete" data-id="${bookmark.id}" type="button" aria-label="Delete bookmark" title="Delete"><span class="more-icon"><i></i><i></i><i></i></span></button>
      </div>
    </div>
    <h3><a href="${escapeHtml(normalizeUrl(bookmark.url))}" target="_blank" rel="noreferrer">${escapeHtml(bookmark.title)}</a></h3>
    <p class="card-note">${escapeHtml(bookmark.note || getDomain(bookmark.url))}</p>
    <div class="card-footer">
      <span class="collection-pill" style="--tag-color:${collection.color}"><span></span>${escapeHtml(collection.name)}</span>
      <time class="date-added" datetime="${bookmark.createdAt}">${relativeDate(bookmark.createdAt)}</time>
    </div>
  </article>`;
}

function render() { renderCollections(); renderBookmarks(); }

function openModal() {
  modalBackdrop.classList.add("open");
  modalBackdrop.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  setTimeout(() => document.querySelector("#urlInput").focus(), 150);
}

function closeModal() {
  modalBackdrop.classList.remove("open");
  modalBackdrop.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
  bookmarkForm.reset();
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove("show"), 2500);
}

function addCollection() {
  const name = window.prompt("Name your new collection");
  if (!name?.trim()) return;
  const idBase = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "collection";
  const id = `${idBase}-${Date.now().toString().slice(-4)}`;
  const color = ["#b68bc7", "#dc9eaa", "#d5ab6d", "#83a7b7", "#93a677"][collections.length % 5];
  collections.push({ id, name: name.trim().slice(0, 28), color });
  persist();
  activeFilter = id;
  render();
  showToast(`“${name.trim()}” is ready.`);
}

document.addEventListener("click", event => {
  const filterButton = event.target.closest("[data-filter]");
  if (filterButton) {
    activeFilter = filterButton.dataset.filter;
    document.querySelectorAll(".nav-item").forEach(item => item.classList.toggle("active", item === filterButton));
    render();
  }

  const action = event.target.closest("[data-action]");
  if (action) {
    const index = bookmarks.findIndex(bookmark => bookmark.id === action.dataset.id);
    if (index < 0) return;
    if (action.dataset.action === "favorite") {
      bookmarks[index].favorite = !bookmarks[index].favorite;
      showToast(bookmarks[index].favorite ? "Added to your favorites." : "Removed from favorites.");
    }
    if (action.dataset.action === "delete") {
      const title = bookmarks[index].title;
      bookmarks.splice(index, 1);
      showToast(`“${title}” was removed.`);
    }
    persist();
    render();
  }
});

document.querySelectorAll("#newBookmarkButton, #addButton, #emptyAddButton").forEach(button => button.addEventListener("click", openModal));
document.querySelector("#modalClose").addEventListener("click", closeModal);
document.querySelector("#modalCancel").addEventListener("click", closeModal);
document.querySelector("#addCollectionButton").addEventListener("click", addCollection);
document.querySelector("#settingsButton").addEventListener("click", () => showToast("Luma keeps your links privately in this browser."));
document.querySelector("#profileButton").addEventListener("click", () => showToast("Your personal library is looking lovely."));
document.querySelector("#sortButton").addEventListener("click", () => {
  newestFirst = !newestFirst;
  document.querySelector("#sortButton").title = newestFirst ? "Sort by newest" : "Sort by oldest";
  render();
  showToast(newestFirst ? "Showing newest first." : "Showing oldest first.");
});
document.querySelector("#viewToggle").addEventListener("click", () => { compactView = !compactView; render(); });
document.querySelector("#mobileMenu").addEventListener("click", () => document.querySelector(".sidebar").classList.toggle("open"));

searchInput.addEventListener("input", event => { searchTerm = event.target.value.trim(); render(); });
bookmarkForm.addEventListener("submit", event => {
  event.preventDefault();
  const formData = new FormData(bookmarkForm);
  const rawUrl = formData.get("url").trim();
  let validUrl;
  try { validUrl = new URL(normalizeUrl(rawUrl)); }
  catch { document.querySelector("#urlInput").setCustomValidity("Please enter a valid web address."); document.querySelector("#urlInput").reportValidity(); return; }
  document.querySelector("#urlInput").setCustomValidity("");
  const bookmark = {
    id: `bookmark-${Date.now()}`,
    url: validUrl.href,
    title: formData.get("title").trim() || titleFromUrl(validUrl.href),
    collection: formData.get("collection"),
    note: formData.get("note").trim(),
    favorite: false,
    createdAt: new Date().toISOString(),
  };
  bookmarks.unshift(bookmark);
  activeFilter = "all";
  persist();
  render();
  closeModal();
  showToast(`“${bookmark.title}” was saved to Luma.`);
});

modalBackdrop.addEventListener("click", event => { if (event.target === modalBackdrop) closeModal(); });
document.addEventListener("keydown", event => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); openModal(); }
  if (event.key === "/" && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") { event.preventDefault(); searchInput.focus(); }
  if (event.key === "Escape" && modalBackdrop.classList.contains("open")) closeModal();
});

const today = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(new Date());
document.querySelector("#dateLabel").textContent = today.toUpperCase();
render();
