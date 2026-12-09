/* ==========================================================
   ملف الجافاسكربت الرئيسي للصفحة الرئيسية (script.js)
   ========================================================== */

/* 1. تفعيل التأثير الزجاجي للهيدر عند التمرير */
const siteHeader = document.querySelector("header");
window.addEventListener("scroll", () => {
  if (!siteHeader) return;
  if (window.scrollY > 40) {
    siteHeader.classList.add("scrolled");
  } else {
    siteHeader.classList.remove("scrolled");
  }
}, { passive: true });

/* 2. إبطاء فيديو الغبار في الواجهة الرئيسية */
const dust = document.querySelector(".dust-video");
if (dust) {
  dust.muted = true;
  dust.playbackRate = 0.5;
  dust.play().catch(() => {});
}

/* 3. الاتصال بـ Supabase */
const SUPABASE_URL = "https://rdteboxckawtenslcpim.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_VR4vQCCWNurO9YqESUK0KQ_cP0MAOZT";
const homeDb = window.supabase
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

/* أدوات مساعدة للتنسيق والحماية */
function escapeHomeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function stripHomeHtml(html) {
  const div = document.createElement("div");
  div.innerHTML = html || "";
  return (div.textContent || "").trim();
}

function getHomePostStatus(post) {
  const m = post && post.meta && post.meta.status ? String(post.meta.status).toLowerCase() : "";
  if (m === "approved" || m === "publish") return "published";
  if (m) return m;
  if (post && post.status) return String(post.status).toLowerCase();
  return post && post.publish_at ? "published" : "draft";
}

function formatHomeDate(dateVal) {
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("ar-IQ", {
    day: "numeric",
    month: "long",
    year: "numeric"
  }).format(d);
}

/* 4. جلب أخبار المؤسسة المنشورة وعرضها في شريط الأخبار بالصفحة الرئيسية */
async function loadHomeNews() {
  const track = document.getElementById("newsTrack");
  if (!track || !homeDb) return;

  try {
    const { data, error } = await homeDb
      .from("posts")
      .select("*")
      .eq("type", "news")
      .order("created_at", { ascending: false });

    if (error || !Array.isArray(data)) return;

    const publishedNews = data
      .filter((p) => getHomePostStatus(p) === "published")
      .sort((a, b) => new Date(b.publish_at || b.created_at) - new Date(a.publish_at || a.created_at));

    if (!publishedNews.length) return;

    const fallbackImgs = ["images/d1.jpg", "images/d2.jpg", "images/d3.jpg", "images/d4.jpg"];

    const renderCard = (item, idx, isClone = false) => {
      const meta = item.meta || {};
      const title = escapeHomeHtml(item.title || "خبر");
      const badge = escapeHomeHtml(meta.category || "أخبار المؤسسة");
      const img = escapeHomeHtml(meta.cover_image || item.cover_image || fallbackImgs[idx % fallbackImgs.length]);
      const dateStr = escapeHomeHtml(formatHomeDate(item.publish_at || item.created_at));
      const rawExcerpt = meta.excerpt || item.excerpt || stripHomeHtml(meta.content || item.content || "").slice(0, 140);
      const excerpt = escapeHomeHtml(rawExcerpt);

      return `
        <article class="news-card" ${isClone ? 'aria-hidden="true"' : ""}>
          <div class="news-thumb">
            <span class="news-badge">${badge}</span>
            <img src="${img}" alt="${isClone ? "" : title}" loading="lazy">
          </div>
          <div class="news-body">
            <div class="news-meta">
              <span>${dateStr}</span>
              <span>•</span>
              <span>المأوى</span>
            </div>
            <h3>${title}</h3>
            <p>${excerpt}</p>
            <a href="news.html" class="news-link" ${isClone ? 'tabindex="-1"' : ""}>اقرأ الخبر ←</a>
          </div>
        </article>
      `;
    };

    const originalCards = publishedNews.map((item, idx) => renderCard(item, idx, false)).join("");
    const clonedCards = publishedNews.map((item, idx) => renderCard(item, idx, true)).join("");

    track.innerHTML = originalCards + clonedCards;
  } catch (err) {
    console.error("خطأ في تحميل أخبار الرئيسية:", err);
  }
}

/* 5. تفعيل السهم الأيمن والأيسر في شريط الأخبار */
function setupNewsControls() {
  const marquee = document.getElementById("newsMarquee");
  const track = document.getElementById("newsTrack");
  const prevBtn = document.getElementById("newsPrevBtn");
  const nextBtn = document.getElementById("newsNextBtn");
  if (!marquee || !track) return;

  let manualOffset = 0;
  let resumeTimer = null;

  function applyOffset(delta) {
    track.style.animationPlayState = "paused";
    track.style.transition = "transform 0.35s ease";

    const maxShift = Math.max(0, track.scrollWidth / 2);
    manualOffset += delta;

    if (manualOffset < 0) {
      manualOffset = maxShift > 0 ? Math.max(0, maxShift - Math.abs(delta)) : 0;
    } else if (maxShift > 0 && manualOffset >= maxShift) {
      manualOffset = 0;
    }

    track.style.transform = `translateX(${manualOffset}px)`;

    clearTimeout(resumeTimer);
    resumeTimer = setTimeout(() => {
      track.style.transition = "";
      track.style.transform = "";
      track.style.animationPlayState = "";
      manualOffset = 0;
    }, 3500);
  }

  prevBtn?.addEventListener("click", (e) => {
    e.preventDefault();
    applyOffset(-340);
  });

  nextBtn?.addEventListener("click", (e) => {
    e.preventDefault();
    applyOffset(340);
  });
}

/* 6. تشغيل الدوال عند اكتمال تحميل الصفحة */
window.addEventListener("DOMContentLoaded", () => {
  setupNewsControls();
  loadHomeNews();
});