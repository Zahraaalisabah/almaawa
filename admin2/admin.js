const SUPABASE_URL = "https://rdteboxckawtenslcpim.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_VR4vQCCWNurO9YqESUK0KQ_cP0MAOZT";

let db = null;
let allContent = [];
let allPages = [];
let allDossiersList = [];
let quillContent = null;
let quillPage = null;

const $ = (id) => document.getElementById(id);

const typeNames = {
  news: "أخبار المؤسسة",
  research: "الأبحاث والدراسات",
  article: "المقالات",
  dossier: "الملفات المعرفية",
  book: "الإصدارات",
  dialogue: "النشاطات"
};

const statusNames = {
  draft: "مسودة",
  in_review: "قيد المراجعة",
  published: "منشور",
  new: "جديدة",
  replied: "تم الرد",
  closed: "مغلقة",
  received: "مستلمة",
  under_review: "قيد المراجعة",
  accepted: "مقبول",
  rejected: "مرفوض"
};

// التصنيفات / الأنواع الفرعية لكل صفحة حسب نوع المحتوى
const pageCategoriesMap = {
  news: [],
  article: [],
  research: [
    "الدراسات البحثية",
    "الأوراق العلمية",
    "أوراق السياسات",
    "التقارير البحثية",
    "مراجعات الكتب",
    "الإصدارات الخاصة"
  ],
  dossier: [
    "الاستعمار وما بعده",
    "الهوية والذاكرة",
    "المعرفة والسلطة",
    "الثقافة والسياسة"
  ],
  dialogue: [
    "شاهد",
    "نشاطات المؤسسة"
  ],
  book: [
    "كتاب",
    "مجلة"
  ]
};

// أسماء الصفحات الثابتة
const defaultStaticPages = [
  { id: "home", slug: "home", title: "الرئيسية", description: "", content: { body: "" } },
  { id: "research", slug: "research", title: "الأبحاث والدراسات", description: "", content: { body: "" } },
  { id: "articles", slug: "articles", title: "المقالات", description: "", content: { body: "" } },
  { id: "dossiers", slug: "dossiers", title: "الملفات المعرفية", description: "", content: { body: "" } },
  { id: "library", slug: "library", title: "المكتبة", description: "", content: { body: "" } },
  { id: "dialogues", slug: "dialogues", title: "الحوارات والفعاليات", description: "", content: { body: "" } },
  { id: "about", slug: "about", title: "عن المأوى", description: "", content: { body: "" } },
  { id: "contact", slug: "contact", title: "تواصل معنا", description: "", content: { body: "" } }
];

function showMessage(message, isError = false) {
  const el = $("globalMessage");
  if (!el) return;
  el.textContent = message;
  el.style.color = isError ? "#9b5144" : "#2d5a3c";
  setTimeout(() => {
    if (el.textContent === message) el.textContent = "";
  }, 5000);
}

function slugify(value, isNew = false) {
  const base = String(value || "").trim().toLowerCase()
    .replace(/[^\u0600-\u06ff\w\s-]/g, "")
    .replace(/\s+/g, "-").replace(/-+/g, "-").slice(0, 80) || `item-${Date.now()}`;
  return isNew ? `${base}-${Date.now().toString(36).slice(-4)}` : base;
}

function normalizeStatus(val) {
  if (!val) return null;
  const s = String(val).trim().toLowerCase();
  if (s === "approved" || s === "publish" || s === "published") return "published";
  if (s === "draft") return "draft";
  if (s === "in_review" || s === "review") return "in_review";
  return s;
}

function getPostStatus(item) {
  if (!item) return "draft";
  const fromMeta = normalizeStatus(item.meta && item.meta.status);
  if (fromMeta) return fromMeta;
  const fromCol = normalizeStatus(item.status);
  if (fromCol) return fromCol;
  if (item.publish_at) return "published";
  return "draft";
}

function statusBadge(status) {
  return `<span class="status ${status}">${statusNames[status] || status || "—"}</span>`;
}

function dateLabel(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("ar-IQ", { year: "numeric", month: "short", day: "numeric" }).format(d);
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function updateCategoryOptions(typeVal, currentVal = "") {
  const select = $("itemCategory");
  const hint = $("categoryHint");
  if (!select) return;
  const list = pageCategoriesMap[typeVal] || [];
  if (!list.length) {
    select.innerHTML = '<option value="">لا يوجد تصنيف فرعي</option>';
    select.value = "";
    select.disabled = true;
    if (hint) hint.textContent = typeVal === "article" || typeVal === "news"
      ? "هذا النوع يُنشر دون تصنيف فرعي."
      : "لا توجد تصنيفات معرفة لهذا النوع حالياً.";
    return;
  }
  select.disabled = false;
  select.innerHTML = '<option value="">اختاري النوع</option>' +
    list.map(cat => `<option value="${escapeHtml(cat)}">${escapeHtml(cat)}</option>`).join("");
  select.value = currentVal && list.includes(currentVal) ? currentVal : "";
  if (hint) hint.textContent = "اختاري النوع المناسب حتى يظهر المحتوى ضمن القسم الصحيح.";
}

$("itemType")?.addEventListener("change", (e) => {
  updateCategoryOptions(e.target.value);
});

async function refreshDossiersSelect(selectedId = "", selectedTitle = "") {
  const selectEl = $("itemDossierSelect");
  if (!selectEl || !db) return;

  try {
    const { data, error } = await db
      .from("posts")
      .select("id, title, type")
      .eq("type", "dossier")
      .order("created_at", { ascending: false });

    if (!error && Array.isArray(data)) {
      allDossiersList = data;
    }
  } catch (err) {
    console.warn("تعذر تحديث قائمة الملفات المعرفية:", err);
  }

  const optionsHtml = allDossiersList.map(d =>
    `<option value="${escapeHtml(d.id)}" data-title="${escapeHtml(d.title || "")}">${escapeHtml(d.title || "ملف بدون عنوان")}</option>`
  ).join("");

  selectEl.innerHTML =
    `<option value=""> (ليس تابعاً لملف معرفي)</option>` +
    optionsHtml;

  if (selectedId && allDossiersList.some(d => String(d.id) === String(selectedId))) {
    selectEl.value = String(selectedId);
  } else if (selectedTitle) {
    const matched = allDossiersList.find(d =>
      String(d.title || "").trim().toLowerCase() === String(selectedTitle || "").trim().toLowerCase()
    );
    if (matched) selectEl.value = String(matched.id);
    else selectEl.value = "";
  } else {
    selectEl.value = "";
  }
}

// تهيئة محررات النصوص
function initEditors() {
  const toolbar = [
    [{ header: [2, 3, false] }],
    ["bold", "italic", "underline", "blockquote"],
    [{ list: "ordered" }, { list: "bullet" }],
    ["link", "clean"]
  ];
  if ($("contentEditor")) {
    quillContent = new Quill("#contentEditor", {
      theme: "snow",
      modules: { toolbar },
      placeholder: "اكتبي نص الدراسة أو المقال هنا..."
    });
  }
  if ($("pageEditor")) {
    quillPage = new Quill("#pageEditor", {
      theme: "snow",
      modules: { toolbar },
      placeholder: "اكتبي محتوى الصفحة..."
    });
  }
}

// رفع ملف إلى Supabase Storage
async function uploadToStorage(file, folder = "uploads") {
  const ext = file.name.split(".").pop();
  const fileName = `${folder}/${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${ext}`;
  const { error } = await db.storage.from("almaawa-media").upload(fileName, file, { upsert: true });
  if (error) throw error;
  const { data } = db.storage.from("almaawa-media").getPublicUrl(fileName);
  return data.publicUrl;
}

async function init() {
  initEditors();
  db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  window._almaawaDb = db;
  const { data: { session } } = await db.auth.getSession();
  if (session) await enterApp(session.user);
}

async function enterApp(user) {
  const { data: profile, error } = await db.from("profiles").select("full_name,role").eq("id", user.id).single();
  if (error || !profile || !["admin", "editor", "author", "reviewer"].includes(profile.role)) {
    await db.auth.signOut();
    $("loginMessage").textContent = "هذا الحساب غير مخوّل للدخول إلى لوحة الإدارة.";
    return;
  }
  $("loginView").classList.add("hidden");
  $("appView").classList.remove("hidden");
  $("userName").textContent = profile.full_name || user.email;
  $("userRole").textContent = ({ admin: "مدير النظام", editor: "محرر", author: "كاتب", reviewer: "مراجع" })[profile.role] || profile.role;

  setupNavigation();
  await loadDashboardData();
}

// ربط القائمة الجانبية وتنقل الصفحات
function setupNavigation() {
  document.querySelectorAll(".nav-item").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".nav-item").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      const viewName = btn.getAttribute("data-view");
      openView(viewName);
    });
  });

  document.querySelectorAll("[data-go]").forEach(el => {
    el.addEventListener("click", () => {
      const target = el.getAttribute("data-go");
      const matchingBtn = document.querySelector(`.nav-item[data-view="${target}"]`);
      if (matchingBtn) matchingBtn.click();
    });
  });
}

function openView(name) {
  document.querySelectorAll(".view").forEach(v => v.classList.add("hidden"));
  const targetView = $(name + "View");
  if (targetView) targetView.classList.remove("hidden");

  const titles = {
    dashboard: "الرئيسية",
    content: "المحتوى والمنشورات",
    pages: "صفحات الموقع",
    messages: "رسائل التواصل",
    submissions: "طلبات النشر",
    settings: "إعدادات الموقع"
  };
  if ($("pageTitle")) $("pageTitle").textContent = titles[name] || "لوحة التحكم";

  if (name === "dashboard") loadDashboardData();
  else if (name === "content") loadContentList();
  else if (name === "pages") loadPagesList();
  else if (name === "messages") loadMessagesList();
  else if (name === "submissions") loadSubmissionsList();
  else if (name === "settings") loadSettingsForm();
}

$("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("loginMessage").textContent = "جارٍ تسجيل الدخول…";
  const { data, error } = await db.auth.signInWithPassword({ email: $("email").value.trim(), password: $("password").value });
  if (error) {
    $("loginMessage").textContent = "تعذّر تسجيل الدخول: " + error.message;
    return;
  }
  await enterApp(data.user);
});

$("logoutBtn").addEventListener("click", async () => {
  if (db) await db.auth.signOut();
  location.reload();
});

// 1. لوحة الرئيسية والاحصائيات (جدول posts)
async function loadDashboardData() {
  try {
    const { data: posts, error } = await db.from("posts").select("*");
    if (error) throw error;

    allContent = posts || [];
    allDossiersList = allContent.filter(p => p.type === "dossier");

    const total = allContent.length;
    const published = allContent.filter(p => getPostStatus(p) === "published").length;
    const drafts = allContent.filter(p => ["draft", "in_review"].includes(getPostStatus(p))).length;

    const { count: msgCount } = await db.from("contact_messages").select("*", { count: "exact", head: true });

    $("totalCount").textContent = total;
    $("publishedCount").textContent = published;
    $("draftCount").textContent = drafts;
    $("messageCount").textContent = msgCount || 0;

    const recentBody = $("recentRows");
    if (recentBody) {
      if (allContent.length === 0) {
        recentBody.innerHTML = `<tr><td colspan="5" class="empty">لا توجد منشورات حالياً</td></tr>`;
      } else {
        recentBody.innerHTML = allContent.slice(0, 5).map(item => `
          <tr>
            <td>${escapeHtml(item.title || "بدون عنوان")}</td>
            <td>${typeNames[item.type] || item.type || "مقال"}</td>
            <td>${statusBadge(getPostStatus(item))}</td>
            <td>${dateLabel(item.updated_at || item.created_at)}</td>
            <td><button class="btn-sm" onclick="editContentItem('${item.id}')">تعديل</button></td>
          </tr>
        `).join("");
      }
    }
  } catch (err) {
    console.error("Dashboard error:", err);
  }
}

// 2. إدارة المحتوى والمنشورات (جدول posts)
async function loadContentList() {
  const rowsEl = $("contentRows");
  rowsEl.innerHTML = `<tr><td colspan="7" class="empty">جارٍ تحميل المحتوى…</td></tr>`;

  try {
    const { data, error } = await db.from("posts").select("*");
    if (error) throw error;
    allContent = data || [];
    allDossiersList = allContent.filter(p => p.type === "dossier");
    renderContentTable(allContent);
  } catch (err) {
    rowsEl.innerHTML = `<tr><td colspan="7" class="empty">حدث خطأ أثناء تحميل البيانات</td></tr>`;
  }
}

function renderContentTable(items) {
  const rowsEl = $("contentRows");
  if (!items || items.length === 0) {
    rowsEl.innerHTML = `<tr><td colspan="7" class="empty">لا توجد مواد مطابقة</td></tr>`;
    return;
  }

  rowsEl.innerHTML = items.map(item => {
    const cover = item.cover_image || (item.meta && item.meta.cover_image);
    const author = item.author || (item.meta && item.meta.author) || "—";
    const cat = (item.meta && (item.meta.category || item.meta.sub_category)) || "";
    const linkedDossier = (item.meta && (item.meta.dossier_title || item.meta.dossier)) || "";
    const typeLabel = typeNames[item.type] || item.type || "—";
    const status = getPostStatus(item);
    return `
      <tr>
        <td>
          ${cover ? `<img class="thumb" src="${escapeHtml(cover)}" alt="غلاف">` : `<div class="thumb-empty">📖</div>`}
        </td>
        <td>
          <strong>${escapeHtml(item.title)}</strong>
          ${linkedDossier ? `<br><small style="color:var(--muted,#666)">ملف: ${escapeHtml(linkedDossier)}</small>` : ""}
        </td>
        <td>${escapeHtml(typeLabel)}${cat ? `<br><small style="color:var(--muted,#666)">${escapeHtml(cat)}</small>` : ""}</td>
        <td>${escapeHtml(author)}</td>
        <td>${statusBadge(status)}</td>
        <td>${dateLabel(item.created_at)}</td>
        <td>
          <div class="actions-cell">
            <button class="btn-sm" onclick="editContentItem('${item.id}')">تعديل</button>
            <button class="btn-sm danger" onclick="deleteContentItem('${item.id}')">حذف</button>
          </div>
        </td>
      </tr>
    `;
  }).join("");
}

// الفلاتر في جدول المحتوى
$("contentSearch")?.addEventListener("input", filterContent);
$("typeFilter")?.addEventListener("change", filterContent);
$("statusFilter")?.addEventListener("change", filterContent);

function filterContent() {
  const query = $("contentSearch").value.toLowerCase();
  const typeVal = $("typeFilter").value;
  const statusVal = $("statusFilter").value;

  const filtered = allContent.filter(item => {
    const titleMatch = (item.title || "").toLowerCase().includes(query);
    const authorMatch = (item.author || (item.meta && item.meta.author) || "").toLowerCase().includes(query);
    const matchesQuery = titleMatch || authorMatch;

    const matchesType = !typeVal || item.type === typeVal;
    const matchesStatus = !statusVal || getPostStatus(item) === statusVal;

    return matchesQuery && matchesType && matchesStatus;
  });

  renderContentTable(filtered);
}

// إضافة / تعديل منشور
const contentDialog = $("contentDialog");
$("quickAddBtn")?.addEventListener("click", () => openContentDialog());
$("newContentBtn")?.addEventListener("click", () => openContentDialog());
$("closeDialog")?.addEventListener("click", () => contentDialog.close());
$("cancelDialog")?.addEventListener("click", () => contentDialog.close());

async function openContentDialog(item = null) {
  $("contentFormMessage").textContent = "";
  $("editItemId").value = item ? item.id : "";
  $("dialogKicker").textContent = item ? "تعديل منشور" : "منشور جديد";
  $("dialogTitle").textContent = item ? "تعديل مادة معرفية" : "إضافة محتوى جديد";
  $("saveContentBtn").textContent = item ? "حفظ التعديلات" : "حفظ ونشر المحتوى";

  const meta = (item && item.meta) || {};
  const initialType = item ? (item.type || "article") : "news";
  const initialCat = item ? (item.category || meta.category || meta.sub_category || "") : "";

  $("itemTitle").value = item ? (item.title || "") : "";
  $("itemType").value = initialType;
  updateCategoryOptions(initialType, initialCat);

  const existingDossierId = meta.dossier_id || (item && item.dossier_id) || "";
  const existingDossierTitle = meta.dossier_title || meta.dossier || (item && item.dossier_title) || "";
  await refreshDossiersSelect(existingDossierId, existingDossierTitle);

  $("itemAuthor").value = item ? (item.author || meta.author || "") : "";
  if ($("itemReadTime")) {
    $("itemReadTime").value = item ? (item.read_time || meta.read_time || meta.readTime || "") : "";
  }
  if ($("itemVideoUrl")) {
    $("itemVideoUrl").value = item ? (item.video_url || meta.video_url || meta.video || "") : "";
  }
  $("itemExcerpt").value = item ? (item.excerpt || meta.excerpt || "") : "";
  $("itemStatus").value = item ? getPostStatus(item) : "published";
  $("itemFeatured").checked = item ? !!(item.is_featured || meta.is_featured) : false;

  $("itemCoverUrl").value = item ? (item.cover_image || meta.cover_image || "") : "";
  $("itemPdfUrl").value = item ? (item.pdf_url || meta.pdf_url || "") : "";
  $("coverPreviewText").textContent = $("itemCoverUrl").value ? "مرفوعة مسبقاً" : "";
  $("pdfPreviewText").textContent = $("itemPdfUrl").value ? "مرفوع مسبقاً" : "";

  if ($("itemCoverFile")) $("itemCoverFile").value = "";
  if ($("itemPdfFile")) $("itemPdfFile").value = "";

  if (quillContent) {
    const bodyContent = item ? (item.content || meta.content || meta.body || "") : "";
    quillContent.root.innerHTML = bodyContent;
  }

  contentDialog.showModal();
}

$("contentForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("contentFormMessage").textContent = "جارٍ الحفظ والنشر…";

  try {
    const id = $("editItemId").value;
    const existingItem = id ? allContent.find(p => String(p.id) === String(id)) : null;

    let coverUrl = $("itemCoverUrl").value;
    let pdfUrl = $("itemPdfUrl").value;

    const coverFile = $("itemCoverFile").files[0];
    if (coverFile) {
      coverUrl = await uploadToStorage(coverFile, "covers");
    }

    const pdfFile = $("itemPdfFile").files[0];
    if (pdfFile) {
      pdfUrl = await uploadToStorage(pdfFile, "documents");
    }

    const { data: { user } } = await db.auth.getUser();
    const title = $("itemTitle").value.trim();
    const statusVal = normalizeStatus($("itemStatus").value) || "draft";
    const nowIso = new Date().toISOString();

    const dossierSelect = $("itemDossierSelect");
    const chosenDossierId = dossierSelect ? dossierSelect.value.trim() : "";
    const chosenOption = dossierSelect && dossierSelect.selectedIndex >= 0
      ? dossierSelect.options[dossierSelect.selectedIndex]
      : null;
    const chosenDossierTitle = chosenDossierId && chosenOption
      ? (chosenOption.getAttribute("data-title") || chosenOption.textContent || "").trim()
      : "";

    const chosenType = $("itemType").value;

    const videoUrl = $("itemVideoUrl") ? $("itemVideoUrl").value.trim() : "";

    const payload = {
      title,
      slug: existingItem && existingItem.slug ? existingItem.slug : slugify(title, !id),
      type: chosenType,
      meta: {
        ...(existingItem && existingItem.meta ? existingItem.meta : {}),
        author: $("itemAuthor").value.trim(),
        category: $("itemCategory") && !$("itemCategory").disabled ? $("itemCategory").value : "",
        read_time: $("itemReadTime") ? $("itemReadTime").value.trim() : "",
        excerpt: $("itemExcerpt").value.trim(),
        content: quillContent ? quillContent.root.innerHTML : "",
        cover_image: coverUrl,
        pdf_url: pdfUrl,
        video_url: videoUrl,
        dossier_id: chosenDossierId,
        dossier_title: chosenDossierTitle,
        status: statusVal,
        is_featured: $("itemFeatured").checked
      },
      publish_at: statusVal === "published" ? nowIso : null,
      updated_at: nowIso
    };

    if (!id && user && user.id) {
      payload.created_by = user.id;
    }

    let res;
    if (id) {
      res = await db.from("posts").update(payload).eq("id", id);
    } else {
      res = await db.from("posts").insert([payload]);
    }

    if (res.error) throw res.error;

    $("contentFormMessage").textContent = "تم الحفظ بنجاح!";
    contentDialog.close();
    await loadContentList();
    await loadDashboardData();
  } catch (err) {
    $("contentFormMessage").textContent = "خطأ أثناء الحفظ: " + err.message;
  }
});

window.editContentItem = function (id) {
  const item = allContent.find(p => String(p.id) === String(id));
  if (item) openContentDialog(item);
};

window.deleteContentItem = async function (id) {
  if (!confirm("هل أنت متأكد من حذف هذه المادة نهائياً؟")) return;
  const { error } = await db.from("posts").delete().eq("id", id);
  if (error) {
    alert("تعذّر الحذف: " + error.message);
  } else {
    loadContentList();
    loadDashboardData();
  }
};

// 3. صفحات الموقع (جدول site_pages + أسماء الصفحات الثابتة)
async function loadPagesList() {
  const select = $("pageSelect");
  if (!select) return;

  try {
    const { data, error } = await db.from("site_pages").select("*");
    if (error) throw error;

    const dbPages = Array.isArray(data) ? data : [];
    const merged = [...dbPages];

    defaultStaticPages.forEach(def => {
      const exists = merged.some(
        p => String(p.slug || "").toLowerCase() === def.slug || String(p.id) === def.id
      );
      if (!exists) merged.push(def);
    });

    allPages = merged;
    select.innerHTML = allPages
      .map(p => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.title || p.slug)}</option>`)
      .join("");

    if (allPages.length > 0) {
      populatePageForm(allPages[0].id);
    }
  } catch (err) {
    console.error("Pages load error:", err);
    allPages = [...defaultStaticPages];
    select.innerHTML = allPages
      .map(p => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.title || p.slug)}</option>`)
      .join("");
    if (allPages.length > 0) {
      populatePageForm(allPages[0].id);
    }
  }
}

$("pageSelect")?.addEventListener("change", (e) => populatePageForm(e.target.value));

function populatePageForm(id) {
  const page = allPages.find(p => String(p.id) === String(id));
  if (!page) return;

  $("pageHeading").value = page.title || "";
  $("pageSubtitle").value = page.description || "";
  if (quillPage) {
    let contentVal = "";
    if (typeof page.content === "string") contentVal = page.content;
    else if (page.content && typeof page.content === "object") contentVal = page.content.body || JSON.stringify(page.content);
    quillPage.root.innerHTML = contentVal;
  }
}

$("pageForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = $("pageSelect").value;
  if (!id) return;

  const currentPage = allPages.find(p => String(p.id) === String(id));
  const payload = {
    title: $("pageHeading").value.trim(),
    description: $("pageSubtitle").value.trim(),
    content: { body: quillPage ? quillPage.root.innerHTML : "" },
    updated_at: new Date().toISOString()
  };

  try {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(id));
    if (isUuid) {
      const { error } = await db.from("site_pages").update(payload).eq("id", id);
      if (error) throw error;
    } else {
      const slugVal = (currentPage && currentPage.slug) || String(id);
      const { data: existingBySlug } = await db.from("site_pages").select("id").eq("slug", slugVal).maybeSingle();
      if (existingBySlug && existingBySlug.id) {
        const { error } = await db.from("site_pages").update(payload).eq("id", existingBySlug.id);
        if (error) throw error;
      } else {
        const { error } = await db.from("site_pages").insert([{ slug: slugVal, ...payload }]);
        if (error) throw error;
      }
    }
    showMessage("تم حفظ تعديلات الصفحة بنجاح!");
    await loadPagesList();
  } catch (err) {
    showMessage("خطأ في حفظ الصفحة: " + err.message, true);
  }
});

// 4. الصور والوسائط (جدول media_assets)
async function loadMediaLibrary() {
  const grid = $("mediaGrid");
  if (!grid) return;
  grid.innerHTML = `<p class="empty">جارٍ تحميل الملفات…</p>`;

  try {
    const { data, error } = await db.from("media_assets").select("*").order("created_at", { ascending: false });
    if (error) throw error;

    if (!data || data.length === 0) {
      grid.innerHTML = `<p class="empty">لا توجد ملفات مرفوعة حالياً</p>`;
      return;
    }

    grid.innerHTML = data.map(m => `
      <div class="media-card">
        ${m.file_type && m.file_type.startsWith("image") ? `<img src="${escapeHtml(m.file_path)}" alt="صورة">` : `<div class="file-icon">📄 ملف</div>`}
        <div class="media-info">
          <small title="${escapeHtml(m.file_name)}">${escapeHtml(m.file_name || "ملف بدون اسم")}</small>
          <div class="media-btns">
            <button class="btn-sm" onclick="navigator.clipboard.writeText('${escapeHtml(m.file_path)}'); alert('تم نسخ الرابط!');">نسخ الرابط</button>
            <button class="btn-sm danger" onclick="deleteMedia('${m.id}')">حذف</button>
          </div>
        </div>
      </div>
    `).join("");
  } catch (err) {
    grid.innerHTML = `<p class="empty">تعذّر تحميل الوسائط</p>`;
  }
}

$("mediaUploadInput")?.addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  showMessage("جارٍ رفع الملف…");

  try {
    const publicUrl = await uploadToStorage(file, "library");
    const { error } = await db.from("media_assets").insert([{
      file_name: file.name,
      file_path: publicUrl,
      file_type: file.type,
      file_size: file.size,
      created_at: new Date().toISOString()
    }]);

    if (error) throw error;
    showMessage("تم رفع الملف بنجاح!");
    loadMediaLibrary();
  } catch (err) {
    showMessage("خطأ في الرفع: " + err.message, true);
  }
});

window.deleteMedia = async function (id) {
  if (!confirm("هل تريد حذف هذا الملف؟")) return;
  const { error } = await db.from("media_assets").delete().eq("id", id);
  if (error) alert("تعذّر الحذف: " + error.message);
  else loadMediaLibrary();
};

// 5. رسائل التواصل (جدول contact_messages)
async function loadMessagesList() {
  const rowsEl = $("messageRows");
  if (!rowsEl) return;
  rowsEl.innerHTML = `<tr><td colspan="6" class="empty">جارٍ التحميل…</td></tr>`;

  try {
    const { data, error } = await db.from("contact_messages").select("*").order("created_at", { ascending: false });
    if (error) throw error;

    if (!data || data.length === 0) {
      rowsEl.innerHTML = `<tr><td colspan="6" class="empty">لا توجد رسائل جديدة</td></tr>`;
      return;
    }

    rowsEl.innerHTML = data.map(m => `
      <tr>
        <td><strong>${escapeHtml(m.name)}</strong></td>
        <td>${escapeHtml(m.email)}</td>
        <td>${escapeHtml(m.subject || "بدون موضوع")}</td>
        <td>${statusBadge(m.is_read ? "replied" : "new")}</td>
        <td>${dateLabel(m.created_at)}</td>
        <td><button class="btn-sm" onclick="viewMessage('${m.id}')">عرض الرسالة</button></td>
      </tr>
    `).join("");
    window._cachedMessages = data;
  } catch (err) {
    rowsEl.innerHTML = `<tr><td colspan="6" class="empty">حدث خطأ أثناء تحميل الرسائل</td></tr>`;
  }
}

window.viewMessage = function (id) {
  const msg = (window._cachedMessages || []).find(m => String(m.id) === String(id));
  if (!msg) return;

  const detailDialog = $("detailDialog");
  $("detailKicker").textContent = "رسالة تواصل";
  $("detailTitle").textContent = msg.subject || "بدون موضوع";
  $("detailBody").innerHTML = `
    <p><strong>المرسل:</strong> ${escapeHtml(msg.name)} (${escapeHtml(msg.email)})</p>
    <p><strong>التاريخ:</strong> ${dateLabel(msg.created_at)}</p>
    <hr style="border: 0; border-top: 1px solid var(--line); margin: 10px 0;">
    <p style="white-space: pre-wrap;">${escapeHtml(msg.message)}</p>
  `;

  const statusSelect = $("detailStatusSelect");
  statusSelect.innerHTML = `
    <option value="false" ${!msg.is_read ? "selected" : ""}>جديدة (غير مقروءة)</option>
    <option value="true" ${msg.is_read ? "selected" : ""}>تم الاطلاع / الرد</option>
  `;

  $("saveDetailStatusBtn").onclick = async () => {
    const val = statusSelect.value === "true";
    const { error } = await db.from("contact_messages").update({ is_read: val }).eq("id", id);
    if (error) alert("خطأ: " + error.message);
    else {
      detailDialog.close();
      loadMessagesList();
    }
  };

  detailDialog.showModal();
};

// 6. طلبات النشر (جدول submissions)
async function loadSubmissionsList() {
  const rowsEl = $("submissionRows");
  if (!rowsEl) return;
  rowsEl.innerHTML = `<tr><td colspan="6" class="empty">جارٍ التحميل…</td></tr>`;

  try {
    const { data, error } = await db.from("submissions").select("*").order("created_at", { ascending: false });
    if (error) throw error;

    if (!data || data.length === 0) {
      rowsEl.innerHTML = `<tr><td colspan="6" class="empty">لا توجد طلبات نشر حالياً</td></tr>`;
      return;
    }

    rowsEl.innerHTML = data.map(s => `
      <tr>
        <td><strong>${escapeHtml(s.title || s.subject || "طلب بحث")}</strong></td>
        <td>${escapeHtml(s.author_name || s.name || "كاتب")}</td>
        <td>${escapeHtml(s.email || "—")}</td>
        <td>${statusBadge(s.status || "received")}</td>
        <td>${dateLabel(s.created_at)}</td>
        <td><button class="btn-sm" onclick="viewSubmission('${s.id}')">معاينة الطلب</button></td>
      </tr>
    `).join("");
    window._cachedSubmissions = data;
  } catch (err) {
    rowsEl.innerHTML = `<tr><td colspan="6" class="empty">تعذّر تحميل الطلبات</td></tr>`;
  }
}

window.viewSubmission = function (id) {
  const sub = (window._cachedSubmissions || []).find(s => String(s.id) === String(id));
  if (!sub) return;

  const detailDialog = $("detailDialog");
  $("detailKicker").textContent = "طلب نشر مادة";
  $("detailTitle").textContent = sub.title || sub.subject || "طلب جديد";
  $("detailBody").innerHTML = `
    <p><strong>صاحب الطلب:</strong> ${escapeHtml(sub.author_name || sub.name)} (${escapeHtml(sub.email || "بدون بريد")})</p>
    <p><strong>التاريخ:</strong> ${dateLabel(sub.created_at)}</p>
    <hr style="border: 0; border-top: 1px solid var(--line); margin: 10px 0;">
    <p style="white-space: pre-wrap;">${escapeHtml(sub.content || sub.message || "لا توجد تفاصيل نصية")}</p>
    ${sub.file_url ? `<p style="margin-top:10px;"><a href="${escapeHtml(sub.file_url)}" target="_blank" class="btn-sm">تحميل الملف المرفق ↗</a></p>` : ""}
  `;

  const statusSelect = $("detailStatusSelect");
  statusSelect.innerHTML = `
    <option value="received" ${sub.status === "received" ? "selected" : ""}>مستلمة</option>
    <option value="under_review" ${sub.status === "under_review" ? "selected" : ""}>قيد المراجعة</option>
    <option value="accepted" ${sub.status === "accepted" ? "selected" : ""}>مقبول للنشر</option>
    <option value="rejected" ${sub.status === "rejected" ? "selected" : ""}>مرفوض</option>
  `;

  $("saveDetailStatusBtn").onclick = async () => {
    const newStatus = statusSelect.value;
    const { error } = await db.from("submissions").update({ status: newStatus, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) alert("خطأ: " + error.message);
    else {
      detailDialog.close();
      loadSubmissionsList();
    }
  };

  detailDialog.showModal();
};

$("closeDetailDialog")?.addEventListener("click", () => $("detailDialog").close());
$("cancelDetailBtn")?.addEventListener("click", () => $("detailDialog").close());

// 7. إعدادات الموقع العامة (جدول site_settings)
async function loadSettingsForm() {
  try {
    const { data, error } = await db.from("site_settings").select("*").limit(1).single();
    if (error && error.code !== "PGRST116") throw error;

    if (data) {
      $("setSiteName").value = data.site_name || "";
      $("setTagline").value = data.site_tagline || "";
      $("setEmail").value = data.contact_email || "";
      $("setPhone").value = data.phone || "";
      $("setAddress").value = data.address || "";
      $("setFb").value = data.facebook_url || "";
      $("setTw").value = data.twitter_url || "";
      $("setYt").value = data.youtube_url || "";
      $("setTg").value = data.telegram_url || "";
      window._settingsId = data.id;
    }
  } catch (err) {
    console.error("Settings load error:", err);
  }
}

$("settingsForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  showMessage("جارٍ حفظ الإعدادات…");

  const payload = {
    site_name: $("setSiteName").value.trim(),
    site_tagline: $("setTagline").value.trim(),
    contact_email: $("setEmail").value.trim(),
    phone: $("setPhone").value.trim(),
    address: $("setAddress").value.trim(),
    facebook_url: $("setFb").value.trim(),
    twitter_url: $("setTw").value.trim(),
    youtube_url: $("setYt").value.trim(),
    telegram_url: $("setTg").value.trim(),
    updated_at: new Date().toISOString()
  };

  try {
    let error;
    if (window._settingsId) {
      const res = await db.from("site_settings").update(payload).eq("id", window._settingsId);
      error = res.error;
    } else {
      const res = await db.from("site_settings").insert([payload]);
      error = res.error;
    }

    if (error) throw error;
    showMessage("تم حفظ إعدادات الموقع بنجاح!");
  } catch (err) {
    showMessage("خطأ أثناء حفظ الإعدادات: " + err.message, true);
  }
});

// بدء التشغيل عند تحميل الصفحة
window.addEventListener("DOMContentLoaded", init);