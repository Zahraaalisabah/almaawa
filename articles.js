// ===== التصفية بالتصنيفات + البحث =====
(function () {
  var chips = [].slice.call(document.querySelectorAll('.a-chip')),
      q = document.getElementById('q'),
      empty = document.getElementById('empty'),
      cur = 'all';

  function getCards() {
    return [].slice.call(document.querySelectorAll('.a-card'));
  }

  window.runArticlesFilter = function run() {
    var cards = getCards();
    var term = q ? q.value.trim() : '';
    var n = 0;

    cards.forEach(function (c) {
      var ok = (cur === 'all' || c.dataset.cat === cur) && (!term || c.textContent.indexOf(term) > -1);
      c.hidden = !ok;
      if (ok) n++;
    });

    if (empty) empty.hidden = n > 0;
  };

  chips.forEach(function (t) {
    t.addEventListener('click', function () {
      chips.forEach(function (x) { x.classList.remove('on'); });
      t.classList.add('on');
      cur = t.dataset.f || 'all';
      window.runArticlesFilter();
    });
  });

  if (q) q.addEventListener('input', window.runArticlesFilter);

  var searchForm = document.getElementById('searchForm');
  if (searchForm) {
    searchForm.addEventListener('submit', function (e) {
      e.preventDefault();
      window.runArticlesFilter();
    });
  }
})();

// ===== ظهور تدريجي عند التمرير =====
window.initScrollReveal = function () {
  var els = [].slice.call(document.querySelectorAll('.r-card,.a-card,.r-featured,.a-arc,.a-arc-head,.r-toolbar,.a-toolbar'));
  if (!('IntersectionObserver' in window)) {
    els.forEach(function (el) { el.classList.add('in'); });
    return;
  }

  els.forEach(function (el, i) {
    el.classList.add('reveal');
    el.style.setProperty('--d', (i % 3) * 0.1 + 's');
  });

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) {
        e.target.classList.add('in');
        io.unobserve(e.target);
      }
    });
  }, { threshold: 0.12 });

  els.forEach(function (el) { io.observe(el); });
};

window.addEventListener("DOMContentLoaded", window.initScrollReveal);

// ===== تفعيل الهيدر الزجاجي عند التمرير =====
(function () {
  const header = document.querySelector('header');
  if (!header) return;

  function updateHeader() {
    header.classList.toggle('scrolled', window.scrollY > 40);
  }

  window.addEventListener('scroll', updateHeader, { passive: true });
  updateHeader();
})();

// ===== جلب المقالات المنشورة من Supabase + فتح قارئ المقال =====
const SUPABASE_URL = "https://rdteboxckawtenslcpim.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_VR4vQCCWNurO9YqESUK0KQ_cP0MAOZT";
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
window._loadedArticlesMap = window._loadedArticlesMap || {};

function escapeText(val) {
  return String(val ?? "").replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}

function getStatusValue(post) {
  var metaStatus = post && post.meta && post.meta.status ? String(post.meta.status).toLowerCase() : "";
  if (metaStatus === "approved" || metaStatus === "publish") return "published";
  if (metaStatus) return metaStatus;
  if (post && post.status) return String(post.status).toLowerCase();
  return post && post.publish_at ? "published" : "draft";
}

function stripHtml(html) {
  var tmp = document.createElement("div");
  tmp.innerHTML = html || "";
  return (tmp.textContent || tmp.innerText || "").trim();
}

function formatArabicDate(dateStr) {
  if (!dateStr) return "حديث";
  var d = new Date(dateStr);
  if (isNaN(d.getTime())) return "حديث";
  return new Intl.DateTimeFormat("ar-IQ", {
    day: "numeric",
    month: "long",
    year: "numeric"
  }).format(d);
}

function estimateReadTime(text) {
  var words = (text || "").trim().split(/\s+/).filter(Boolean).length;
  var mins = Math.max(3, Math.ceil(words / 180));
  return mins + " دقائق قراءة";
}

function formatCustomReadTime(rawVal, fallbackPlainText) {
  var cleaned = String(rawVal || "").trim();
  if (!cleaned) return estimateReadTime(fallbackPlainText);
  if (/دقائق|دقيقة|min/i.test(cleaned)) return cleaned;
  if (/^\d+$/.test(cleaned)) {
    var num = parseInt(cleaned, 10);
    if (num === 1) return "دقيقة واحدة قراءة";
    if (num === 2) return "دقيقتان قراءة";
    if (num >= 3 && num <= 10) return num + " دقائق قراءة";
    return num + " دقيقة قراءة";
  }
  return cleaned;
}

function getCategoryIconId(cat) {
  var map = {
    "مقالات فكرية": "#i-bulb",
    "تحليلات ثقافية": "#i-chart",
    "قراءات في الكتب": "#i-book",
    "مقالات نقدية": "#i-chat",
    "مقالات رأي": "#i-pen"
  };
  return map[cat] || "#i-bulb";
}

function openArticleReader(dataObj) {
  var dialog = document.getElementById("articleReaderDialog");
  if (!dialog) return;

  document.getElementById("readerMetaTop").innerHTML =
    `<span class="a-tag" style="position:static;display:inline-flex;">${escapeText(dataObj.category || "مقالات فكرية")}</span>`;
  document.getElementById("readerTitle").textContent = dataObj.title || "";
  document.getElementById("readerInfo").innerHTML =
    `<span>الكاتب: ${escapeText(dataObj.author || "هيئة التحرير")}</span>` +
    `<span>التاريخ: ${escapeText(dataObj.dateText || "")}</span>` +
    (dataObj.readTime ? `<span>${escapeText(dataObj.readTime)}</span>` : "");

  var coverWrap = document.getElementById("readerCoverWrap");
  coverWrap.innerHTML = dataObj.cover
    ? `<img src="${escapeText(dataObj.cover)}" alt="${escapeText(dataObj.title)}">`
    : "";

  document.getElementById("readerBody").innerHTML =
    dataObj.bodyHtml || `<p>${escapeText(dataObj.excerpt || "لا يوجد محتوى إضافي لهذا المقال.")}</p>`;

  dialog.showModal();
}

document.addEventListener("click", function (e) {
  var closeBtn = e.target.closest("#closeArticleReader");
  var dialog = document.getElementById("articleReaderDialog");
  if (closeBtn && dialog) {
    dialog.close();
    return;
  }
  if (dialog && e.target === dialog) {
    dialog.close();
    return;
  }

  var trigger = e.target.closest(".a-card .a-more, .a-card h3 a, .a-card .a-fbtn");
  if (!trigger) return;

  e.preventDefault();
  var card = trigger.closest(".a-card");
  var postId = card ? card.getAttribute("data-post-id") : "";

  if (postId && window._loadedArticlesMap[postId]) {
    openArticleReader(window._loadedArticlesMap[postId]);
    return;
  }

  if (card) {
    var titleEl = card.querySelector("h3");
    var imgEl = card.querySelector("img");
    var pEl = card.querySelector("p");
    openArticleReader({
      title: titleEl ? titleEl.textContent.trim() : "مقال",
      category: card.dataset.cat || "مقالات فكرية",
      author: "هيئة التحرير",
      dateText: "",
      readTime: "",
      cover: imgEl ? imgEl.getAttribute("src") : "",
      excerpt: pEl ? pEl.textContent.trim() : "",
      bodyHtml: pEl ? `<p>${escapeText(pEl.textContent.trim())}</p>` : ""
    });
  }
});

async function fetchArticles() {
  var { data, error } = await db
    .from("posts")
    .select("*")
    .eq("type", "article")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("خطأ في جلب المقالات:", error);
    return;
  }

  var publishedPosts = (data || []).filter(function (post) {
    return getStatusValue(post) === "published";
  });

  var container =
    document.getElementById("grid") ||
    document.getElementById("articles-container") ||
    document.querySelector(".a-grid");

  if (!container || publishedPosts.length === 0) return;

  var htmlCards = publishedPosts.map(function (post) {
    var meta = post.meta || {};
    var cover = meta.cover_image || post.cover_image || "images/a-fikri.jpg";
    var author = meta.author || post.author || "هيئة التحرير";
    var category = meta.category || meta.sub_category || "مقالات فكرية";
    var iconId = getCategoryIconId(category);
    var dateText = meta.date_label || formatArabicDate(post.publish_at || post.created_at);
    var rawBody = meta.content || post.content || "";
    var excerpt = meta.excerpt || post.excerpt || stripHtml(rawBody).slice(0, 140);
    var plainBody = stripHtml(rawBody || excerpt);
    var readTime = formatCustomReadTime(meta.read_time || meta.readTime || post.read_time, plainBody);
    var bodyHtml = rawBody || (excerpt ? `<p>${escapeText(excerpt)}</p>` : "");

    window._loadedArticlesMap[String(post.id)] = {
      title: post.title,
      category: category,
      author: author,
      dateText: dateText,
      readTime: readTime,
      cover: cover,
      excerpt: excerpt,
      bodyHtml: bodyHtml
    };

    return `
      <article class="a-card" data-cat="${escapeText(category)}" data-post-id="${escapeText(post.id)}">
        <div class="a-thumb">
          <img src="${escapeText(cover)}" alt="${escapeText(post.title)}">
          <span class="a-tag"><svg class="a-ic"><use href="${iconId}"/></svg>${escapeText(category)}</span>
        </div>
        <div class="a-body">
          <h3><a href="#article-${escapeText(post.id)}">${escapeText(post.title)}</a></h3>
          <div class="a-row">
            <span><svg class="a-ic"><use href="#i-user"/></svg>${escapeText(author)}</span>
            <span><svg class="a-ic"><use href="#i-cal"/></svg>${escapeText(dateText)}</span>
          </div>
          <div class="a-row">
            <span><svg class="a-ic"><use href="#i-clock"/></svg>${escapeText(readTime)}</span>
            <a class="a-more" href="#article-${escapeText(post.id)}">اقرأ المزيد ←</a>
          </div>
        </div>
      </article>
    `;
  }).join("");

  container.insertAdjacentHTML("afterbegin", htmlCards);

  if (typeof window.initScrollReveal === "function") {
    window.initScrollReveal();
  }
  if (typeof window.runArticlesFilter === "function") {
    window.runArticlesFilter();
  }
}

window.addEventListener("DOMContentLoaded", fetchArticles);