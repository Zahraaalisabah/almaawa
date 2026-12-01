// ==========================================================
// ملف JavaScript الشامل لصفحة الملفات المعرفية - مؤسسة المأوى
// ==========================================================

(function () {
  "use strict";

  const SUPABASE_URL = "https://rdteboxckawtenslcpim.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_VR4vQCCWNurO9YqESUK0KQ_cP0MAOZT";

  let cur = "all";
  let dossiersObserver = null;
  let allPublishedPosts = [];

  const qInput = document.getElementById("q");
  const emptyEl = document.getElementById("empty");
  const headEl = document.getElementById("othersHead");
  const featureEl = document.getElementById("featured");
  const searchForm = document.getElementById("searchForm");

  function getCards() {
    return Array.prototype.slice.call(document.querySelectorAll(".d-card"));
  }

  function getChips() {
    return Array.prototype.slice.call(document.querySelectorAll(".d-chip"));
  }

  function escapeText(val) {
    return String(val ?? "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function normalizeCategory(raw) {
    const cleaned = String(raw || "").trim().replace(/\s+/g, " ");
    if (!cleaned || cleaned === "all") return "all";
    return cleaned;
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

  function estimateReadTime(text) {
    const words = (text || "").trim().split(/\s+/).filter(Boolean).length;
    const mins = Math.max(4, Math.ceil(words / 180));
    return mins + " دقائق قراءة";
  }

  function formatCustomReadTime(rawVal, fallbackPlainText) {
    const cleaned = String(rawVal || "").trim();
    if (!cleaned) return estimateReadTime(fallbackPlainText);
    if (/دقائق|دقيقة|min/i.test(cleaned)) return cleaned;
    if (/^\d+$/.test(cleaned)) {
      const num = parseInt(cleaned, 10);
      if (num === 1) return "دقيقة واحدة قراءة";
      if (num === 2) return "دقيقتان قراءة";
      if (num >= 3 && num <= 10) return num + " دقائق قراءة";
      return num + " دقيقة قراءة";
    }
    return cleaned;
  }

  function getPostKindLabel(post) {
    const meta = post.meta || {};
    if (meta.dossier_role && String(meta.dossier_role).trim()) {
      return String(meta.dossier_role).trim();
    }
    const map = {
      research: "دراسة بحثية",
      article: "مقال تحليلي",
      dossier: "ملف معرفي",
      book: "مراجعة كتاب",
      dialogue: "ندوة مسجلة"
    };
    return map[post.type] || post.type || "مادة";
  }

  function buildPostDataObj(post) {
    const meta = post.meta || {};
    const cover = meta.cover_image || post.cover_image || "images/d-1.jpg";
    const author = meta.author || post.author || "هيئة التحرير";
    const rawCat = meta.category || meta.sub_category || post.category || "المعرفة والسلطة";
    const dateText = meta.date_label || formatArabicDate(post.publish_at || post.created_at);
    const rawBody = meta.content || post.content || "";
    const excerpt = meta.excerpt || post.excerpt || stripHtml(rawBody).slice(0, 140);
    const plainBody = stripHtml(rawBody || excerpt);
    const readTime = formatCustomReadTime(meta.read_time || meta.readTime || post.read_time, plainBody);
    const pdfUrl = meta.pdf_url || post.pdf_url || "";
    const bodyHtml = rawBody || (excerpt ? `<p>${escapeText(excerpt)}</p>` : "");

    return {
      id: post.id,
      type: post.type || "article",
      kindLabel: getPostKindLabel(post),
      title: post.title || "",
      category: rawCat,
      author: author,
      dateText: dateText,
      readTime: readTime,
      cover: cover,
      excerpt: excerpt,
      pdfUrl: pdfUrl,
      bodyHtml: bodyHtml
    };
  }

  // جلب المنشورات المرتبطة بهذا الملف فقط (حسب dossier_id أو dossier_title)
  function getRelatedPostsForDossier(dossierObj) {
    if (!dossierObj || !Array.isArray(allPublishedPosts) || allPublishedPosts.length === 0) {
      return [];
    }

    const dossierIdStr = String(dossierObj.id || "").trim();
    const dossierTitleNorm = String(dossierObj.title || "").trim().toLowerCase();

    return allPublishedPosts
      .filter(function (p) {
        if (dossierIdStr && String(p.id) === dossierIdStr) return false;
        const m = p.meta || {};
        const linkedId = String(m.dossier_id || p.dossier_id || "").trim();
        const linkedTitle = String(m.dossier_title || m.dossier || p.dossier_title || p.dossier || "")
          .trim()
          .toLowerCase();

        const matchById = dossierIdStr && linkedId && linkedId === dossierIdStr;
        const matchByTitle = dossierTitleNorm && linkedTitle && linkedTitle === dossierTitleNorm;
        return Boolean(matchById || matchByTitle);
      })
      .map(buildPostDataObj);
  }

  function matchEl(el, term) {
    if (!el) return false;
    const elCat = normalizeCategory(el.dataset.cat || "");
    const text = el.textContent.toLowerCase();
    const okCat = (cur === "all" || elCat === cur);
    const okTerm = (!term || text.indexOf(term) > -1);
    return okCat && okTerm;
  }

  function runFilter() {
    const term = qInput ? qInput.value.trim().toLowerCase() : "";
    const items = getCards();
    let visibleCards = 0;

    items.forEach(function (c) {
      const ok = matchEl(c, term);
      c.hidden = !ok;
      if (ok) {
        visibleCards++;
        c.classList.add("in");
      }
    });

    const fOk = featureEl ? matchEl(featureEl, term) : false;
    if (featureEl) {
      featureEl.hidden = !fOk;
      if (fOk) featureEl.classList.add("in");
    }

    if (headEl) headEl.hidden = (visibleCards === 0);
    if (emptyEl) emptyEl.hidden = (visibleCards > 0 || fOk);
  }

  function bindFilterEvents() {
    getChips().forEach(function (t) {
      if (t.dataset.bound === "1") return;
      t.dataset.bound = "1";
      t.addEventListener("click", function () {
        getChips().forEach(function (x) { x.classList.remove("on"); });
        this.classList.add("on");
        cur = normalizeCategory(this.dataset.f || "all");
        runFilter();
      });
    });

    if (qInput && qInput.dataset.bound !== "1") {
      qInput.dataset.bound = "1";
      qInput.addEventListener("input", runFilter);
    }

    if (searchForm && searchForm.dataset.bound !== "1") {
      searchForm.dataset.bound = "1";
      searchForm.addEventListener("submit", function (e) {
        e.preventDefault();
        runFilter();
      });
    }
  }

  function renderDossierBodyAndPosts(dataObj) {
    const bodyEl = document.getElementById("dReaderBody");
    if (!bodyEl) return;

    const introHtml =
      (dataObj.excerpt ? `<p class="d-reader-lead"><strong>${escapeText(dataObj.excerpt)}</strong></p>` : "") +
      (dataObj.bodyHtml || "");

    const relatedPosts = getRelatedPostsForDossier(dataObj);

    window._dossierItemsMap = window._dossierItemsMap || {};
    relatedPosts.forEach(function (item) {
      window._dossierItemsMap[String(item.id)] = item;
    });

    let postsSectionHtml = "";
    if (relatedPosts.length > 0) {
      const groupedMap = {};
      const groupOrder = [];
      relatedPosts.forEach(function (item) {
        const kind = item.kindLabel || "مادة";
        if (!groupedMap[kind]) {
          groupedMap[kind] = [];
          groupOrder.push(kind);
        }
        groupedMap[kind].push(item);
      });

      const groupsHtml = groupOrder.map(function (kind) {
        const rowsHtml = groupedMap[kind].map(function (item) {
          return `
            <div class="d-reader-post-item">
              <div>
                <h4>${escapeText(item.title)}</h4>
                <p>${escapeText(item.excerpt || "")}</p>
                <small>${escapeText(item.author)}${item.dateText ? " • " + escapeText(item.dateText) : ""}</small>
              </div>
              <div class="d-reader-post-actions">
                <button type="button" class="d-reader-open-post" data-dossier-post-id="${escapeText(item.id)}">اقرأ المزيد ←</button>
                ${item.pdfUrl ? `<a href="${escapeText(item.pdfUrl)}" target="_blank" rel="noopener">PDF ↗</a>` : ""}
              </div>
            </div>
          `;
        }).join("");

        return `
          <div class="d-reader-group">
            <div class="d-reader-group-title">${escapeText(kind)} (${groupedMap[kind].length})</div>
            <div class="d-reader-posts-list">${rowsHtml}</div>
          </div>
        `;
      }).join("");

      postsSectionHtml = `
        <div class="d-reader-posts">
          <h3>منشورات هذا الملف (${relatedPosts.length})</h3>
          ${groupsHtml}
        </div>
      `;
    } else {
      postsSectionHtml = `
        <div class="d-reader-posts">
          <h3>منشورات هذا الملف</h3>
          <p class="d-reader-empty-sub">لا توجد منشورات مرتبطة بهذا الملف حالياً.</p>
        </div>
      `;
    }

    bodyEl.innerHTML = introHtml + postsSectionHtml;
  }

  function openDossierReader(dataObj, options) {
    const opts = options || {};
    const dialog = document.getElementById("dossierReaderDialog");
    if (!dialog) {
      if (dataObj && dataObj.pdfUrl) {
        window.open(dataObj.pdfUrl, "_blank", "noopener");
      }
      return;
    }

    const metaTop = document.getElementById("dReaderMetaTop");
    const titleEl = document.getElementById("dReaderTitle");
    const infoEl = document.getElementById("dReaderInfo");
    const coverWrap = document.getElementById("dReaderCoverWrap");
    const bodyEl = document.getElementById("dReaderBody");
    const pdfWrap = document.getElementById("dReaderPdfWrap");

    if (metaTop) {
      const badgeLabel = opts.isSubPost
        ? (dataObj.kindLabel || "مادة")
        : (dataObj.category || "ملف معرفي");
      metaTop.innerHTML = `<span class="d-badge">${escapeText(badgeLabel)}</span>`;
    }

    if (titleEl) titleEl.textContent = dataObj.title || "";

    if (infoEl) {
      infoEl.innerHTML =
        (dataObj.author ? `<span>الكاتب / الباحث: ${escapeText(dataObj.author)}</span>` : "") +
        (dataObj.dateText ? `<span>التاريخ: ${escapeText(dataObj.dateText)}</span>` : "") +
        (dataObj.readTime ? `<span>${escapeText(dataObj.readTime)}</span>` : "");
    }

    if (coverWrap) {
      coverWrap.innerHTML = dataObj.cover
        ? `<img src="${escapeText(dataObj.cover)}" alt="${escapeText(dataObj.title)}">`
        : "";
    }

    if (opts.isSubPost) {
      if (bodyEl) {
        const backBtnHtml = opts.parentDossier
          ? `<div style="margin-bottom:16px;"><button type="button" class="d-reader-back-btn" id="backToParentDossier">→ العودة إلى الملف</button></div>`
          : "";
        window._activeParentDossier = opts.parentDossier || null;
        bodyEl.innerHTML = backBtnHtml + (dataObj.bodyHtml || `<p>${escapeText(dataObj.excerpt || "")}</p>`);
      }
    } else {
      window._activeParentDossier = dataObj;
      renderDossierBodyAndPosts(dataObj);
    }

    

    if (typeof dialog.showModal === "function") {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
    dialog.scrollTop = 0;
  }

  document.addEventListener("click", function (e) {
    const closeBtn = e.target.closest("#closeDossierReader");
    const dialog = document.getElementById("dossierReaderDialog");

    if (closeBtn && dialog) {
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
      return;
    }

    if (dialog && e.target === dialog) {
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
      return;
    }

    const backBtn = e.target.closest("#backToParentDossier");
    if (backBtn && window._activeParentDossier) {
      e.preventDefault();
      openDossierReader(window._activeParentDossier, { isSubPost: false });
      return;
    }

    const subPostBtn = e.target.closest("[data-dossier-post-id]");
    if (subPostBtn) {
      e.preventDefault();
      const subId = subPostBtn.getAttribute("data-dossier-post-id");
      const subMap = window._dossierItemsMap || {};
      if (subId && subMap[subId]) {
        openDossierReader(subMap[subId], {
          isSubPost: true,
          parentDossier: window._activeParentDossier || null
        });
      }
      return;
    }

    const featBtn = e.target.closest("#featured .d-btn");
    if (featBtn && featureEl) {
      e.preventDefault();
      const fTitle = featureEl.querySelector("h2");
      const fSub = featureEl.querySelector("h3");
      const fDesc = featureEl.querySelector("p");
      const fImg = featureEl.querySelector("img");
      openDossierReader({
        id: "featured-dossier",
        title: fTitle ? fTitle.textContent.trim() : "ملف معرفي",
        category: featureEl.dataset.cat || "الاستعمار وما بعده",
        author: "",
        dateText: "",
        readTime: "",
        cover: fImg ? fImg.getAttribute("src") : "",
        excerpt: fSub ? fSub.textContent.trim() : "",
        bodyHtml: fDesc ? `<p>${escapeText(fDesc.textContent.trim())}</p>` : ""
      });
      return;
    }

    const trigger = e.target.closest(".d-card .d-foot a, .d-card h3 a");
    if (!trigger) return;

    const card = trigger.closest(".d-card");
    const postId = card ? card.getAttribute("data-post-id") : "";
    const loadedMap = window._loadedDossiersMap || {};

    if (postId && loadedMap[postId]) {
      e.preventDefault();
      openDossierReader(loadedMap[postId]);
      return;
    }

    if (card) {
      const titleEl = card.querySelector("h3");
      const imgEl = card.querySelector("img");
      const pEl = card.querySelector(".d-body p");
      const dateSpan = card.querySelector(".d-foot span");
      if (dialog) {
        e.preventDefault();
        openDossierReader({
          id: card.dataset.cat || (titleEl ? titleEl.textContent.trim() : "dossier"),
          title: titleEl ? titleEl.textContent.trim() : "ملف معرفي",
          category: card.dataset.cat || "ملف معرفي",
          author: "",
          dateText: dateSpan ? dateSpan.textContent.trim() : "",
          readTime: "",
          cover: imgEl ? imgEl.getAttribute("src") : "",
          excerpt: pEl ? pEl.textContent.trim() : "",
          bodyHtml: pEl ? `<p>${escapeText(pEl.textContent.trim())}</p>` : ""
        });
      }
    }
  });

  function initScrollReveal() {
    const revealElements = document.querySelectorAll(".d-reveal, .d-card, .d-feature, .d-why, .d-hero");

    revealElements.forEach(function (el, index) {
      if (!el.classList.contains("d-reveal")) {
        el.classList.add("d-reveal");
      }
      el.style.setProperty("--d", `${(index % 4) * 0.12}s`);
    });

    if (!("IntersectionObserver" in window)) {
      revealElements.forEach(function (el) { el.classList.add("in"); });
      return;
    }

    if (!dossiersObserver) {
      dossiersObserver = new IntersectionObserver(function (entries, obs) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            obs.unobserve(entry.target);
          }
        });
      }, {
        root: null,
        rootMargin: "0px 0px -50px 0px",
        threshold: 0.15
      });
    }

    document.querySelectorAll(".d-reveal").forEach(function (el) {
      if (!el.classList.contains("in")) {
        dossiersObserver.observe(el);
      }
    });
  }

  const libHeader = document.querySelector("header");
  if (libHeader) {
    window.addEventListener("scroll", function () {
      if (window.scrollY > 30) {
        libHeader.classList.add("scrolled");
      } else {
        libHeader.classList.remove("scrolled");
      }
    }, { passive: true });
  }

  async function fetchDossiers() {
    if (!window.supabase || typeof window.supabase.createClient !== "function") return;

    const supabaseClient = window._almaawaDb || (window._almaawaDb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY));
    const { data, error } = await supabaseClient
      .from("posts")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("خطأ في جلب الملفات المعرفية:", error);
      return;
    }

    allPublishedPosts = (data || []).filter(function (post) {
      return getPostStatus(post) === "published";
    });

    const dossierPosts = allPublishedPosts.filter(function (post) {
      return post.type === "dossier";
    });

    const container =
      document.getElementById("grid") ||
      document.getElementById("dossiers-container") ||
      document.querySelector(".d-grid");

    if (!container || dossierPosts.length === 0) return;

    window._loadedDossiersMap = window._loadedDossiersMap || {};

    const htmlCards = dossierPosts.map(function (post) {
      const meta = post.meta || {};
      const cover = meta.cover_image || post.cover_image || "images/d-1.jpg";
      const author = meta.author || post.author || "هيئة التحرير";
      const rawCat = meta.category || meta.sub_category || "المعرفة والسلطة";
      const normalizedCat = normalizeCategory(rawCat);
      const dateText = meta.date_label || formatArabicDate(post.publish_at || post.created_at);
      const rawBody = meta.content || post.content || "";
      const excerpt = meta.excerpt || post.excerpt || stripHtml(rawBody).slice(0, 140);
      const plainBody = stripHtml(rawBody || excerpt);
      const readTime = formatCustomReadTime(meta.read_time || meta.readTime || post.read_time, plainBody);
      const pdfUrl = meta.pdf_url || post.pdf_url || "";
      const bodyHtml = rawBody || "";

      const dataObj = {
        id: post.id,
        title: post.title || "",
        category: rawCat,
        author: author,
        dateText: dateText,
        readTime: readTime,
        cover: cover,
        excerpt: excerpt,
        pdfUrl: pdfUrl,
        bodyHtml: bodyHtml
      };

      window._loadedDossiersMap[String(post.id)] = dataObj;

      return `
        <article class="d-card d-reveal in" data-cat="${escapeText(normalizedCat)}" data-post-id="${escapeText(post.id)}">
          <img src="${escapeText(cover)}" alt="${escapeText(post.title)}">
          <div class="d-body">
            <h3><a href="#dossier-${escapeText(post.id)}">${escapeText(post.title)}</a></h3>
            <p>${escapeText(excerpt)}</p>
            <div class="d-foot">
              <span><svg class="d-ic"><use href="#i-cal"/></svg>${escapeText(dateText)}</span>
              <a href="#dossier-${escapeText(post.id)}">اقرأ الملف ←</a>
            </div>
          </div>
        </article>
      `;
    }).join("");

    container.insertAdjacentHTML("afterbegin", htmlCards);

    bindFilterEvents();
    initScrollReveal();
    runFilter();
  }

  document.addEventListener("DOMContentLoaded", function () {
    bindFilterEvents();
    initScrollReveal();
    runFilter();
    fetchDossiers();
  });
})();