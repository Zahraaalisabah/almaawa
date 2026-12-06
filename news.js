/* ==========================================================
   صفحة أخبار المؤسسة
- تجلب الأخبار المنشورة من Supabase (جدول posts، النوع: news)
- إن لم توجد أخبار بعد تُعرض أخبار تجريبية حتى لا تبقى الصفحة فارغة
   ========================================================== */

// ===== الاتصال بـ Supabase (نفس إعدادات صفحة المقالات) =====
const SUPABASE_URL = "https://rdteboxckawtenslcpim.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_VR4vQCCWNurO9YqESUK0KQ_cP0MAOZT";
const db = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

const POST_TYPE = "news";          // نوع المحتوى في لوحة الإدارة
const PAGE_SIZE = 6;               // عدد الأخبار في كل دفعة
const DEFAULT_CAT = "أخبار المؤسسة";
const FALLBACK_IMGS = ["images/e-1.jpg", "images/e-2.jpg", "images/e-3.jpg", "images/e-4.jpg"];

// ===== أخبار تجريبية (تُحذف تلقائياً عند وجود أخبار حقيقية) =====
const SAMPLE = [
  { id: "s1", title: "المأوى تطلق سلسلة جديدة من الدراسات حول ما بعد الاستعمار", excerpt: "تضم السلسلة أوراقاً بحثية تتناول إنتاج المعرفة والذاكرة الاستعمارية في السياق العربي.", cat: "إصدارات", date: "2025-11-18", img: "images/e-feat.jpg", featured: true },
  { id: "s2", title: "ندوة حوارية حول الهوية والذاكرة في العراق", excerpt: "أقامت المؤسسة ندوة بمشاركة باحثين وأكاديميين ناقشوا أسئلة الهوية في زمن التحولات.", cat: "فعاليات", date: "2025-11-12", img: "images/e-1.jpg" },
  { id: "s3", title: "توقيع مذكرة تعاون مع مؤسسة بحثية شريكة", excerpt: "تهدف المذكرة إلى تبادل الخبرات ودعم المشاريع البحثية المشتركة.", cat: "شراكات", date: "2025-11-08", img: "images/e-2.jpg" },
  { id: "s4", title: "بيان المؤسسة بشأن حماية التراث الثقافي", excerpt: "أصدرت المؤسسة بياناً تؤكد فيه أهمية صون الذاكرة الثقافية والتراث المادي وغير المادي.", cat: "بيانات", date: "2025-11-03", img: "images/e-3.jpg" },
  { id: "s5", title: "صدور العدد الجديد من النشرة المعرفية", excerpt: "يتضمن العدد مقالات ومراجعات كتب وملفاً خاصاً عن الأرشيف والتاريخ الشفهي.", cat: "إصدارات", date: "2025-10-27", img: "images/e-4.jpg" },
  { id: "s6", title: "ورشة تدريبية في منهجيات البحث النقدي", excerpt: "استضافت المؤسسة ورشة موجهة للباحثين الشباب في أدوات التحليل والكتابة الأكاديمية.", cat: "فعاليات", date: "2025-10-20", img: "images/e-1.jpg" },
  { id: "s7", title: "إطلاق المكتبة الرقمية للمؤسسة", excerpt: "أصبحت الدراسات والإصدارات متاحة للقراءة والتحميل عبر المكتبة الرقمية الجديدة.", cat: "أخبار المؤسسة", date: "2025-10-14", img: "images/e-2.jpg" },
  { id: "s8", title: "مشاركة المؤسسة في مؤتمر دولي للدراسات الثقافية", excerpt: "قدّم باحثو المؤسسة أوراقاً حول المعرفة والسلطة في العالم العربي.", cat: "أخبار المؤسسة", date: "2025-10-05", img: "images/e-3.jpg" }
];

// ===== أدوات مساعدة =====
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function stripHtml(html) {
  const t = document.createElement("div");
  t.innerHTML = html || "";
  return (t.textContent || "").trim();
}

// تنظيف HTML القادم من قاعدة البيانات قبل عرضه داخل نافذة القراءة
function sanitize(html) {
  const doc = new DOMParser().parseFromString(html || "", "text/html");
  doc.querySelectorAll("script,style,iframe,object,embed,link,meta,form").forEach((n) => n.remove());
  doc.body.querySelectorAll("*").forEach((el) => {
    [...el.attributes].forEach((a) => {
      const n = a.name.toLowerCase(), v = a.value.trim().toLowerCase();
      if (n.startsWith("on") || ((n === "href" || n === "src") && v.startsWith("javascript:"))) el.removeAttribute(a.name);
    });
  });
  return doc.body.innerHTML;
}

function statusOf(post) {
  const m = post && post.meta && post.meta.status ? String(post.meta.status).toLowerCase() : "";
  if (m === "approved" || m === "publish") return "published";
  if (m) return m;
  if (post && post.status) return String(post.status).toLowerCase();
  return post && post.publish_at ? "published" : "draft";
}

const fmt = (d, o) => { const x = new Date(d); return isNaN(x) ? "" : new Intl.DateTimeFormat("ar-IQ", o).format(x); };
const fullDate = (d) => fmt(d, { day: "numeric", month: "long", year: "numeric" });

// تحويل صف قاعدة البيانات إلى كائن خبر موحّد
function fromPost(p, i) {
  const m = p.meta || {};
  const body = m.content || p.content || "";
  return {
    id: String(p.id),
    title: p.title || "خبر",
    excerpt: m.excerpt || p.excerpt || stripHtml(body).slice(0, 160),
    cat: m.category || DEFAULT_CAT,
    date: p.publish_at || p.created_at,
    img: m.cover_image || p.cover_image || FALLBACK_IMGS[i % FALLBACK_IMGS.length],
    featured: m.featured === true || m.featured === "true",
    body: body
  };
}

// ===== الحالة =====
let items = [], shown = PAGE_SIZE;

// ===== الرسم: أخبار مجمّعة حسب الشهر =====
function renderList() {
  const part = items.slice(0, shown);
  let html = "", lastMonth = "";
  part.forEach((i, k) => {
    const month = fmt(i.date, { month: "long", year: "numeric" });
    if (month !== lastMonth) { html += `<h3 class="n-month">${esc(month)}</h3>`; lastMonth = month; }
    html += `
    <article class="n-item" style="animation-delay:${(k % PAGE_SIZE) * 0.05}s">
      <div class="n-img"><img src="${esc(i.img)}" alt="${esc(i.title)}" loading="lazy"></div>
      <div class="n-info">
        <div class="n-meta">
          <span><svg class="a-ic"><use href="#i-cal"/></svg>${esc(fullDate(i.date))}</span>
          <span class="n-tag">${esc(i.cat)}</span>
        </div>
        <h2>${esc(i.title)}</h2>
        <p class="n-excerpt">${esc(i.excerpt)}</p>
        ${i.body ? `<div class="n-body" hidden>${sanitize(i.body)}</div><button class="n-toggle" type="button">اقرأ المزيد ←</button>` : ""}
      </div>
    </article>`;
  });
  $("#list").innerHTML = html;
  $("#empty").hidden = items.length > 0;
  $("#moreBtn").hidden = items.length <= shown;
}

// ===== الأحداث =====
document.addEventListener("click", (e) => {
  if (e.target.closest("#moreBtn")) { shown += PAGE_SIZE; renderList(); return; }
  const t = e.target.closest(".n-toggle");
  if (t) {
    const info = t.parentElement;
    const body = info.querySelector(".n-body");
    const excerpt = info.querySelector(".n-excerpt");
    const isOpening = body.hidden;
    body.hidden = !isOpening;
    if (excerpt) excerpt.hidden = isOpening;
    t.textContent = isOpening ? "إخفاء ↑" : "اقرأ المزيد ←";
  }
});

// الهيدر الزجاجي عند التمرير
(function () {
  const h = document.querySelector("header");
  if (!h) return;
  const up = () => h.classList.toggle("scrolled", window.scrollY > 40);
  window.addEventListener("scroll", up, { passive: true });
  up();
})();

// ===== التحميل =====
async function init() {
  $("#list").innerHTML = '<div class="n-skel"></div><div class="n-skel"></div><div class="n-skel"></div>';
  let list = [];

  if (db) {
    const { data, error } = await db.from("posts").select("*").eq("type", POST_TYPE).order("created_at", { ascending: false });
    if (error) console.error("خطأ في جلب الأخبار:", error);
    else list = (data || []).filter((p) => statusOf(p) === "published").map(fromPost);
  }

  if (!list.length) {
    list = SAMPLE.map((s) => ({
      ...s,
      body: `<p>${esc(s.excerpt)}</p><p>تفاصيل موسعة للخبر ضمن نشاطات «مؤسسة المأوى للدراسات والإعلام»، حيث يُعرض النص الكامل هنا فور نشر الأخبار الحقيقية من لوحة الإدارة.</p>`
    }));
  }

  items = list.sort((a, b) => new Date(b.date) - new Date(a.date));
  renderList();
}
window.addEventListener("DOMContentLoaded", init);