// ==========================================================
// ملف JavaScript الشامل لصفحة الحوارات والفعاليات - مؤسسة المأوى
// ==========================================================

(function () {
  "use strict";

  const SUPABASE_URL = "https://rdteboxckawtenslcpim.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_VR4vQCCWNurO9YqESUK0KQ_cP0MAOZT";

  let currentFilter = "all";

  const mainEl = document.getElementById("main");
  const headEl = document.getElementById("archHead");
  const emptyEl = document.getElementById("empty");
  const featureEl = document.getElementById("feature");
  const upcomingEl = document.getElementById("upcoming");

  function getTabs() {
    return Array.prototype.slice.call(document.querySelectorAll(".e-tab"));
  }

  function getCards() {
    return Array.prototype.slice.call(document.querySelectorAll(".e-card"));
  }

  function escapeText(val) {
    return String(val ?? "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function getPostStatus(post) {
    const metaStatus = post && post.meta && post.meta.status ? String(post.meta.status).trim().toLowerCase() : "";
    if (metaStatus === "approved" || metaStatus === "publish" || metaStatus === "published") return "published";
    if (metaStatus) return metaStatus;
    if (post && post.status) {
      const colStatus = String(post.status).trim().toLowerCase();
      if (colStatus === "approved" || colStatus === "publish" || colStatus === "published") return "published";
      return colStatus;
    }
    return post && post.publish_at ? "published" : "draft";
  }

  function stripHtml(html) {
    const tmp = document.createElement("div");
    tmp.innerHTML = html || "";
    return (tmp.textContent || tmp.innerText || "").trim();
  }

  function formatArabicDate(dateStr) {
    if (!dateStr) return "حديث";
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "حديث";
    return new Intl.DateTimeFormat("ar-IQ", {
      day: "numeric",
      month: "long",
      year: "numeric"
    }).format(d);
  }

  function parseEventDayAndMonth(post, meta) {
    const rawDate = meta.event_date || meta.date_label || post.publish_at || post.created_at || "";
    const d = new Date(rawDate);
    if (!isNaN(d.getTime())) {
      const day = new Intl.DateTimeFormat("ar-IQ", { day: "numeric" }).format(d);
      const month = new Intl.DateTimeFormat("ar-IQ", { month: "long" }).format(d);
      return { day: day, month: month };
    }
    const cleaned = String(rawDate).trim();
    const numMatch = cleaned.match(/\d+/);
    return {
      day: numMatch ? numMatch[0] : "—",
      month: cleaned || "قادم"
    };
  }

  function isUpcomingDialogue(rawCat) {
    const c = String(rawCat || "").trim().toLowerCase();
    return c.indexOf("قادم") > -1 || c.indexOf("upcoming") > -1;
  }

  // استخراج رابط الفيديو من الحقول المخصصة أو من النص إذا وُجد رابط يوتيوب/فيميو/mp4
function extractVideoUrl(post, meta) {
    const m = meta || {};
    const p = post || {};
    const candidates = [
      m.video_url,
      m.videoUrl,
      m.video,
      m.youtube_url,
      m.youtube,
      m.embed_url,
      m.url,
      m.link,
      p.video_url,
      p.video
    ];

    for (let i = 0; i < candidates.length; i++) {
      const val = String(candidates[i] || "").trim();
      if (val && /^https?:\/\//i.test(val)) {
        return val;
      }
    }

    const combinedText = `${m.content || ""} ${m.excerpt || ""} ${p.content || ""} ${p.excerpt || ""}`;
    const urlMatch = combinedText.match(
      /(https?:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/|player\.vimeo\.com\/video\/|vimeo\.com\/)[^\s<"']+|https?:\/\/[^\s<"']+\.(?:mp4|webm|ogg)(?:\?[^\s<"']*)?)/i
    );
    return urlMatch && urlMatch[1] ? urlMatch[1].trim() : "";
  }

  function buildVideoPlayerHtml(rawUrl, title) {
    const url = String(rawUrl || "").trim();
    if (!url) return "";

    const safeUrl = escapeText(url);
    const safeTitle = escapeText(title || "تسجيل الفيديو");

    const ytMatch = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
    if (ytMatch && ytMatch[1]) {
      const embedUrl = `https://www.youtube.com/embed/${ytMatch[1]}`;
      return `
        <div class="e-reader-video" style="margin-bottom:18px;border-radius:12px;overflow:hidden;background:#000;aspect-ratio:16/9;">
          <iframe src="${escapeText(embedUrl)}" title="${safeTitle}" style="width:100%;height:100%;border:0;" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe>
        </div>
      `;
    }

    const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    if (vimeoMatch && vimeoMatch[1]) {
      const vimeoEmbed = `https://player.vimeo.com/video/${vimeoMatch[1]}`;
      return `
        <div class="e-reader-video" style="margin-bottom:18px;border-radius:12px;overflow:hidden;background:#000;aspect-ratio:16/9;">
          <iframe src="${escapeText(vimeoEmbed)}" title="${safeTitle}" style="width:100%;height:100%;border:0;" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>
        </div>
      `;
    }

    if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(url)) {
      return `
        <div class="e-reader-video" style="margin-bottom:18px;border-radius:12px;overflow:hidden;background:#000;">
          <video src="${safeUrl}" controls preload="metadata" style="width:100%;max-height:380px;display:block;"></video>
        </div>
      `;
    }

    return `
      <div class="e-reader-video" style="margin-bottom:18px;border-radius:12px;overflow:hidden;background:#000;aspect-ratio:16/9;">
        <iframe src="${safeUrl}" title="${safeTitle}" style="width:100%;height:100%;border:0;" allow="autoplay; fullscreen" allowfullscreen></iframe>
      </div>
    `;
  }

  function mapDialogueCategoryToKinds(rawCat, hasVideo, hasPdf) {
    const c = String(rawCat || "").trim().toLowerCase();
    const kinds = [];

    if (c.indexOf("قادم") > -1 || c.indexOf("upcoming") > -1) {
      return "upcoming";
    }

    const isExplicitRead =
      c.indexOf("اقرأ") > -1 ||
      c.indexOf("read") > -1 ||
      c.indexOf("ملخص") > -1 ||
      c.indexOf("نص") > -1 ||
      c.indexOf("ملف") > -1 ||
      c.indexOf("مقال") > -1;

    const isExplicitWatch =
      c.indexOf("شاهد") > -1 ||
      c.indexOf("watch") > -1 ||
      c.indexOf("ندوة") > -1 ||
      c.indexOf("محاضر") > -1 ||
      c.indexOf("تسجيل") > -1 ||
      c.indexOf("مصور") > -1;

    const isExplicitMeet =
      c.indexOf("لقاء") > -1 ||
      c.indexOf("مقابل") > -1 ||
      c.indexOf("حوار") > -1 ||
      c.indexOf("meet") > -1;

    if (isExplicitWatch || hasVideo) {
      kinds.push("watch");
    }

    if (isExplicitRead || (!isExplicitWatch && !hasVideo && (hasPdf || !isExplicitMeet))) {
      kinds.push("read");
    }

    if (isExplicitMeet) {
      kinds.push("meet");
      if (!isExplicitRead && !hasVideo) {
        kinds.push("watch");
      }
    }

    if (kinds.length === 0) {
      kinds.push(hasVideo ? "watch" : "read");
    }

    return kinds.filter(function (item, pos, arr) {
      return arr.indexOf(item) === pos;
    }).join(" ");
  }

  function hasKind(el, k) {
    if (!el || !el.dataset.kinds) return false;
    return el.dataset.kinds.split(/\s+/).indexOf(k) > -1;
  }

  function applyFilter(f) {
    currentFilter = f || "all";
    const onlyUpcoming = currentFilter === "upcoming";
    const cards = getCards();

    if (mainEl) {
      mainEl.classList.toggle("only-upcoming", onlyUpcoming);
    }

    let visibleCards = 0;
    cards.forEach(function (c) {
      const ok = !onlyUpcoming && (currentFilter === "all" || hasKind(c, currentFilter));
      c.hidden = !ok;
      if (ok) visibleCards++;
    });

    const featVisible = featureEl ? (currentFilter === "all" || hasKind(featureEl, currentFilter)) : false;
    if (featureEl) {
      featureEl.hidden = !featVisible;
    }

    if (headEl) headEl.hidden = onlyUpcoming || visibleCards === 0;
    if (emptyEl) emptyEl.hidden = onlyUpcoming || visibleCards > 0 || featVisible;
  }

  function bindTabs() {
    getTabs().forEach(function (t) {
      if (t.dataset.bound === "1") return;
      t.dataset.bound = "1";
      t.addEventListener("click", function () {
        getTabs().forEach(function (x) {
          x.classList.remove("on");
        });
        this.classList.add("on");
        applyFilter(this.dataset.f || "all");
      });
    });
  }

  const playBtn = document.querySelector(".e-play");
  if (playBtn) {
    playBtn.addEventListener("click", function (e) {
      e.preventDefault();
      const url = playBtn.getAttribute("data-video");
      if (!url) return;
      const box = playBtn.parentNode;
      if (!box) return;
      const iframe = document.createElement("iframe");
      iframe.src = url + (url.indexOf("?") > -1 ? "&" : "?") + "autoplay=1";
      iframe.allow = "autoplay; fullscreen";
      iframe.title = "التسجيل";
      box.classList.remove("baked");
      box.innerHTML = "";
      box.appendChild(iframe);
    });
  }

  function openDialogueModal(dataObj, mode) {
    const dialog = document.getElementById("dialogueReaderDialog");
    const activeMode = mode || (dataObj && dataObj.videoUrl ? "watch" : "read");

    if (!dialog) {
      if (activeMode === "watch" && dataObj && dataObj.videoUrl) {
        window.open(dataObj.videoUrl, "_blank", "noopener");
      } else if (dataObj && dataObj.pdfUrl) {
        window.open(dataObj.pdfUrl, "_blank", "noopener");
      } else if (dataObj && dataObj.videoUrl) {
        window.open(dataObj.videoUrl, "_blank", "noopener");
      }
      return;
    }

    const metaTop = document.getElementById("eReaderMetaTop");
    const titleEl = document.getElementById("eReaderTitle");
    const infoEl = document.getElementById("eReaderInfo");
    const coverWrap = document.getElementById("eReaderCoverWrap");
    const bodyEl = document.getElementById("eReaderBody");
    const linksWrap = document.getElementById("eReaderLinksWrap");

    if (metaTop) {
      const badgeText = dataObj.categoryLabel || (activeMode === "watch" ? "شاهد" : "اقرأ");
      metaTop.innerHTML = `<span class="e-tag">${escapeText(badgeText)}</span>`;
    }
    if (titleEl) titleEl.textContent = dataObj.title || "";
    if (infoEl) {
      infoEl.innerHTML =
        (dataObj.location ? `<span>المكان: ${escapeText(dataObj.location)}</span>` : "") +
        (dataObj.author ? `<span>المتحدث / الضيف: ${escapeText(dataObj.author)}</span>` : "") +
        (dataObj.dateText ? `<span>التاريخ: ${escapeText(dataObj.dateText)}</span>` : "");
    }

    const videoPlayerHtml = dataObj.videoUrl ? buildVideoPlayerHtml(dataObj.videoUrl, dataObj.title) : "";
    const coverImgHtml = dataObj.cover ? `<img src="${escapeText(dataObj.cover)}" alt="${escapeText(dataObj.title)}">` : "";

    if (coverWrap) {
      if (activeMode === "watch") {
        coverWrap.innerHTML =
          videoPlayerHtml ||
          coverImgHtml +
          `<p style="margin:8px 0 14px;font-size:0.9rem;opacity:0.8;">لم يُرفق رابط فيديو بعد؛ يمكنكِ إضافة رابط الفيديو في حقل (رابط الفيديو) من لوحة الإدارة.</p>`;
      } else {
        coverWrap.innerHTML = coverImgHtml || "";
      }
    }

    if (bodyEl) {
      const textContent = dataObj.bodyHtml || (dataObj.excerpt ? `<p>${escapeText(dataObj.excerpt)}</p>` : "");
      bodyEl.innerHTML = textContent || `<p>لا يوجد نص مرفق لهذه المادة.</p>`;
    }

    if (linksWrap) {
      const btns = [];
    // زر شاهد الفيديو المضاف من لوحة التحكم
if (dataObj.videoUrl) {
  btns.push(`
    <a href="${escapeText(dataObj.videoUrl)}"
       target="_blank"
       rel="noopener noreferrer"
       class="e-more">
       شاهد المقطع ↗
    </a>
  `);
}
      // إظهار زر فتح/تحميل ملف PDF فقط في وضع القراءة (أو إذا لم يكن هناك فيديو في وضع المشاهدة)
      if (dataObj.pdfUrl && (activeMode === "read" || !dataObj.videoUrl)) {
        btns.push(`<a href="${escapeText(dataObj.pdfUrl)}" target="_blank" rel="noopener" class="e-more">فتح / تحميل ملف PDF ↗</a>`);
      }
      linksWrap.innerHTML = btns.join(" ");
    }

    if (typeof dialog.showModal === "function") {
      dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
  }

  function coverWrapClear(dialog) {
    const coverWrap = dialog ? dialog.querySelector("#eReaderCoverWrap") : null;
    if (coverWrap) coverWrap.innerHTML = "";
    return true;
  }

  document.addEventListener("click", function (e) {
    const closeBtn = e.target.closest("#closeDialogueReader");
    const dialog = document.getElementById("dialogueReaderDialog");

    if (closeBtn && dialog) {
      coverWrapClear(dialog);
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
      return;
    }

    if (dialog && e.target === dialog) {
      coverWrapClear(dialog);
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
      return;
    }

    const trigger = e.target.closest(".e-ev h3 a, .e-card .e-more, .e-card h3 a");
    if (!trigger) return;

    const upcomingCard = trigger.closest(".e-ev");
    const archiveCard = trigger.closest(".e-card");
    const targetCard = upcomingCard || archiveCard;
    const postId = targetCard ? targetCard.getAttribute("data-post-id") : "";
    const loadedMap = window._loadedDialoguesMap || {};

    let clickedMode = "watch";
    if (currentFilter === "read") {
      clickedMode = "read";
    } else if (currentFilter === "watch") {
      clickedMode = "watch";
    } else if (targetCard && hasKind(targetCard, "read") && !hasKind(targetCard, "watch")) {
      clickedMode = "read";
    }

    if (postId && loadedMap[postId]) {
      e.preventDefault();
      openDialogueModal(loadedMap[postId], clickedMode);
      return;
    }

    if (targetCard && dialog) {
      e.preventDefault();
      const titleEl = targetCard.querySelector("h3");
      const tagEl = targetCard.querySelector(".e-tag");
      const imgEl = targetCard.querySelector("img");
      const dateEl = targetCard.querySelector(".e-line");
      openDialogueModal({
        title: titleEl ? titleEl.textContent.trim() : "حوار وفعالية",
        categoryLabel: tagEl ? tagEl.textContent.trim() : (upcomingCard ? "ندوة قادمة" : "حوار وفعالية"),
        author: "",
        dateText: dateEl ? dateEl.textContent.trim() : "",
        cover: imgEl ? imgEl.getAttribute("src") : "",
        excerpt: "",
        bodyHtml: ""
      }, clickedMode);
    }
  });

  const siteHeader = document.querySelector("header");
  if (siteHeader) {
    function updateHeader() {
      if (window.scrollY > 40) {
        siteHeader.classList.add("scrolled");
      } else {
        siteHeader.classList.remove("scrolled");
      }
    }
    window.addEventListener("scroll", updateHeader, { passive: true });
    updateHeader();
  }

  async function fetchDialogues() {
    if (!window.supabase || typeof window.supabase.createClient !== "function") return;

    const supabaseClient = window._almaawaDb || (window._almaawaDb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY));
    const { data, error } = await supabaseClient
      .from("posts")
      .select("*")
      .eq("type", "dialogue")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("خطأ في جلب الحوارات والفعاليات:", error);
      return;
    }

    const publishedPosts = (data || []).filter(function (post) {
      return getPostStatus(post) === "published";
    });

    if (publishedPosts.length === 0) return;

    window._loadedDialoguesMap = window._loadedDialoguesMap || {};

    const upcomingItems = [];
    const archiveItems = [];

    publishedPosts.forEach(function (post) {
      const meta = post.meta || {};
      const cover = meta.cover_image || post.cover_image || "images/e-1.jpg";
      const author = meta.author || post.author || "";
      const location = meta.location || meta.venue || post.location || "قاعة المأوى – بغداد";
      const rawCat = meta.category || meta.sub_category || post.category || "شاهد";
      const videoUrl = extractVideoUrl(post, meta);
      const pdfUrl = meta.pdf_url || post.pdf_url || "";
      const kinds = mapDialogueCategoryToKinds(rawCat, Boolean(videoUrl), Boolean(pdfUrl));
      const dateText = meta.date_label || formatArabicDate(meta.event_date || post.publish_at || post.created_at);
      const rawBody = meta.content || post.content || "";
      const excerpt = meta.excerpt || post.excerpt || stripHtml(rawBody).slice(0, 140);
      const bodyHtml = rawBody || (excerpt ? `<p>${escapeText(excerpt)}</p>` : "");
      const dayMonth = parseEventDayAndMonth(post, meta);

      const itemObj = {
        id: post.id,
        title: post.title || "",
        categoryLabel: rawCat,
        kinds: kinds,
        author: author,
        location: location,
        dateText: dateText,
        day: dayMonth.day,
        month: dayMonth.month,
        cover: cover || "images/e-ev1.jpg",
        excerpt: excerpt,
        pdfUrl: pdfUrl,
        videoUrl: videoUrl,
        bodyHtml: bodyHtml
      };

      window._loadedDialoguesMap[String(post.id)] = itemObj;

      if (isUpcomingDialogue(rawCat)) {
        upcomingItems.push(itemObj);
      } else {
        archiveItems.push(itemObj);
      }
    });

    if (upcomingEl && upcomingItems.length > 0) {
      const allEvAnchor = upcomingEl.querySelector(".e-allev");
      const upcomingHtml = upcomingItems.map(function (ev) {
        return `
          <article class="e-ev" data-post-id="${escapeText(ev.id)}">
            <div class="e-date"><b>${escapeText(ev.day)}</b><span>${escapeText(ev.month)}</span></div>
            <div class="e-evtxt">
              <h3><a href="#upcoming-${escapeText(ev.id)}">${escapeText(ev.title)}</a></h3>
              <p><svg class="e-ic"><use href="#i-pin"/></svg>${escapeText(ev.location)}</p>
            </div>
            <img src="${escapeText(ev.cover)}" alt="${escapeText(ev.title)}">
          </article>
        `;
      }).join("");

      if (allEvAnchor) {
        allEvAnchor.insertAdjacentHTML("beforebegin", upcomingHtml);
      } else {
        upcomingEl.insertAdjacentHTML("beforeend", upcomingHtml);
      }
    }

    const container =
      document.getElementById("grid") ||
      document.getElementById("dialogues-container") ||
      document.querySelector(".e-grid");

    if (container && archiveItems.length > 0) {
      const htmlCards = archiveItems.map(function (post) {
        return `
          <article class="e-card" data-kinds="${escapeText(post.kinds)}" data-post-id="${escapeText(post.id)}">
            <div class="e-thumb">
              <img src="${escapeText(post.cover)}" alt="${escapeText(post.title)}">
              <span class="e-tag">${escapeText(post.categoryLabel)}</span>
            </div>
            <div class="e-body">
              <h3><a href="#dialogue-${escapeText(post.id)}">${escapeText(post.title)}</a></h3>
              <div class="e-line"><svg class="e-ic"><use href="#i-cal"/></svg>${escapeText(post.dateText)}</div>
              <a class="e-more" href="#dialogue-${escapeText(post.id)}">مشاهدة / قراءة المزيد ←</a>
            </div>
          </article>
        `;
      }).join("");

      container.insertAdjacentHTML("afterbegin", htmlCards);
    }

    bindTabs();
    applyFilter(currentFilter);
  }

  document.addEventListener("DOMContentLoaded", function () {
    bindTabs();
    applyFilter("all");
    fetchDialogues();
  });
})();
(() => {
  const selector = ".e-upcoming, .e-feature, .e-ev, .e-card";

  function applyReveal() {
    const targets = Array.from(document.querySelectorAll(selector)).filter((el) => {
      // نتجاهل العناصر المخفية حالياً بسبب الفلترة أو hidden
      if (el.hidden) return false;
      const style = window.getComputedStyle(el);
      return style.display !== "none" && style.visibility !== "hidden";
    });

    if (!targets.length) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      targets.forEach((el) => {
        el.classList.remove("e-reveal");
        el.classList.add("is-visible");
      });
      return;
    }

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          obs.unobserve(entry.target);
        });
      },
      {
        threshold: 0.1,
        rootMargin: "0px 0px -25px 0px"
      }
    );

    targets.forEach((el, idx) => {
      if (el.classList.contains("is-visible")) return;

      el.classList.add("e-reveal");

      if (el.matches(".e-card, .e-ev")) {
        el.style.transitionDelay = `${(idx % 3) * 60}ms`;
      }

      observer.observe(el);
    });
  }

  window.refreshDialoguesReveal = applyReveal;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", applyReveal);
  } else {
    applyReveal();
  }
})();