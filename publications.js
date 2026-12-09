const PUB_SUPABASE_URL = "https://rdteboxckawtenslcpim.supabase.co";
const PUB_SUPABASE_ANON_KEY = "sb_publishable_VR4vQCCWNurO9YqESUK0KQ_cP0MAOZT";
const pubDb = window.supabase
  ? window.supabase.createClient(PUB_SUPABASE_URL, PUB_SUPABASE_ANON_KEY)
  : null;

function escPub(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function stripPubHtml(html) {
  const div = document.createElement("div");
  div.innerHTML = html || "";
  return (div.textContent || "").trim();
}

function getPubStatus(post) {
  const m = post && post.meta && post.meta.status ? String(post.meta.status).toLowerCase() : "";
  if (m === "approved" || m === "publish") return "published";
  if (m) return m;
  if (post && post.status) return String(post.status).toLowerCase();
  return post && post.publish_at ? "published" : "draft";
}

function formatPubDate(val) {
  if (!val) return "";
  const d = new Date(val);
  if (isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("ar-IQ", {
    day: "numeric",
    month: "long",
    year: "numeric"
  }).format(d);
}

async function loadBooksFromSupabase() {
  const booksContainer = document.querySelector("#books .mag-issues");
  if (!booksContainer || !pubDb) return;

  try {
    const { data, error } = await pubDb
      .from("posts")
      .select("*")
      .eq("type", "book")
      .order("created_at", { ascending: false });

    if (error || !Array.isArray(data) || !data.length) return;

    const publishedBooks = data
      .filter((p) => getPubStatus(p) === "published")
      .sort((a, b) => new Date(b.publish_at || b.created_at) - new Date(a.publish_at || a.created_at));

    if (!publishedBooks.length) return;

    const fallbackImgs = ["images/l-1.jpg", "images/l-2.jpg", "images/l-listbook.jpg"];

    const html = publishedBooks.map((item, idx) => {
      const meta = item.meta || {};
      const title = item.title || "كتاب جديد";
      const author = meta.author || item.author || "مؤسسة المأوى";
      const category = meta.category || "كتاب";
      const dateStr = formatPubDate(item.publish_at || item.created_at);
      const metaText = [author, dateStr].filter(Boolean).join(" • ");
      const img = meta.cover_image || item.cover_image || fallbackImgs[idx % fallbackImgs.length];
      const plainBody = stripPubHtml(meta.content || item.content || "");
      const excerpt = meta.excerpt || item.excerpt || plainBody.slice(0, 180);
      const fullDesc = plainBody || excerpt;
      const pdfUrl = meta.pdf_url || item.pdf_url || "";

      return `
        <article class="issue-row is-db-book">
          <div class="issue-copy">
            <h2>${escPub(title)}</h2>
            <p>${escPub(excerpt)}</p>
            <a href="#" class="issue-btn js-open-item"
              data-badge="${escPub(category)} • إصدارات المأوى"
              data-title="${escPub(title)}"
              data-meta="${escPub(metaText)}"
              data-img="${escPub(img)}"
              data-desc="${escPub(fullDesc)}"
              data-pdf="${escPub(pdfUrl)}">قراءة تفاصيل الكتاب ←</a>
          </div>
          <div class="issue-cover">
            <img src="${escPub(img)}" alt="${escPub(title)}">
          </div>
        </article>
      `;
    }).join("");

    booksContainer.querySelectorAll(".is-db-book").forEach((el) => el.remove());
    booksContainer.insertAdjacentHTML("afterbegin", html);
  } catch (err) {
    console.error("خطأ في جلب الكتب من Supabase:", err);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const header = document.querySelector("header");
  const navDd = document.querySelector(".nav-dd");
  const ddTrigger = document.querySelector(".dd-trigger");
  const viewLinks = document.querySelectorAll("[data-view]");
  const panels = document.querySelectorAll("[data-view-panel]");

  // هيدر زجاجي عند التمرير
  const onScroll = () => {
    if (!header) return;
    header.classList.toggle("scrolled", window.scrollY > 24);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // إظهار قسم الكتب أو المجلات
  function showView(viewName, shouldScroll = false) {
    const targetView = viewName === "books" ? "books" : "magazines";

    panels.forEach((panel) => {
      panel.hidden = panel.dataset.viewPanel !== targetView;
    });

    if (shouldScroll) {
      const targetEl = document.getElementById(targetView);
      targetEl?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  // نقرات القائمة المنسدلة وأزرار التبديل
  viewLinks.forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const view = link.dataset.view;
      showView(view, true);
      history.replaceState(null, "", `#${view}`);
      navDd?.classList.remove("is-open");
      ddTrigger?.setAttribute("aria-expanded", "false");
    });
  });

  // دعم النقر على "الاصدارات" في الموبايل لفتح القائمة المنسدلة
  ddTrigger?.addEventListener("click", (e) => {
    if (window.innerWidth <= 900) {
      e.preventDefault();
      const opened = navDd?.classList.toggle("is-open");
      ddTrigger.setAttribute("aria-expanded", String(Boolean(opened)));
    }
  });

  document.addEventListener("click", (e) => {
    if (navDd && !navDd.contains(e.target)) {
      navDd.classList.remove("is-open");
      ddTrigger?.setAttribute("aria-expanded", "false");
    }
  });

  // مزامنة الرابط (#books أو #magazines)
  function syncHash() {
    if (window.location.hash === "#books") {
      showView("books", false);
    } else {
      showView("magazines", false);
    }
  }
  window.addEventListener("hashchange", syncHash);
  syncHash();

  // نافذة معاينة تفاصيل العدد أو الكتاب (تدعم البطاقات الثابتة والمضافة من قاعدة البيانات)
  const dialog = document.getElementById("pubDialog");
  const closeBtn = document.getElementById("closePubDialog");
  const dlgBadge = document.getElementById("dlgBadge");
  const dlgTitle = document.getElementById("dlgTitle");
  const dlgMeta = document.getElementById("dlgMeta");
  const dlgCover = document.getElementById("dlgCover");
  const dlgDesc = document.getElementById("dlgDesc");

  document.addEventListener("click", (e) => {
    const btn = e.target.closest(".js-open-item");
    if (!btn || !dialog) return;
    e.preventDefault();

    dlgBadge.textContent = btn.dataset.badge || "";
    dlgTitle.textContent = btn.dataset.title || "";
    dlgMeta.textContent = btn.dataset.meta || "";
    dlgCover.innerHTML = btn.dataset.img
      ? `<img src="${escPub(btn.dataset.img)}" alt="${escPub(btn.dataset.title || "")}">`
      : "";

    const pdfUrl = btn.dataset.pdf || "";
    const descText = btn.dataset.desc || "";
    dlgDesc.innerHTML = `${escPub(descText)}${
      pdfUrl
        ? `<div style="margin-top:14px;"><a href="${escPub(pdfUrl)}" target="_blank" rel="noopener" class="issue-btn">تحميل ملف PDF ↗</a></div>`
        : ""
    }`;

    dialog.showModal();
  });

  closeBtn?.addEventListener("click", () => dialog?.close());
  dialog?.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });

  // جلب الكتب المنشورة من Supabase
  loadBooksFromSupabase();
});