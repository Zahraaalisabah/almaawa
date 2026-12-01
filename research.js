// ==========================================================
// ملف JavaScript الشامل لصفحة الأبحاث والدراسات - مؤسسة المأوى
// ==========================================================

(function () {
  'use strict';

  const SUPABASE_URL = "https://rdteboxckawtenslcpim.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_VR4vQCCWNurO9YqESUK0KQ_cP0MAOZT";
  const cardsPerPage = 6;

  let currentCategory = 'all';
  let currentPage = 1;
  let researchObserver = null;

  const qInput = document.getElementById('q');
  const emptyMsg = document.getElementById('empty');
  const searchForm = document.getElementById('searchForm');
  const pagerContainer = document.getElementById('pagination');

  function getCards() {
    return Array.from(document.querySelectorAll('.r-card'));
  }

  function getTabs() {
    return Array.from(document.querySelectorAll('.r-tab'));
  }

  function escapeText(val) {
    return String(val ?? "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // توحيد مسميات الفئات بين اللوحة والصفحة حتى تطابق التبويب بدقة
  function normalizeCategory(raw) {
    const cleaned = String(raw || "").trim().replace(/\s+/g, " ");
    if (!cleaned || cleaned === "all") return "all";
    const aliases = {
      "أوراق السياسات": "أوراق سياسات",
      "أوراق سياسات": "أوراق سياسات",
      "الدراسات البحثية": "دراسات بحثية",
      "دراسات بحثية": "دراسات بحثية",
      "الأوراق العلمية": "أوراق علمية",
      "أوراق علمية": "أوراق علمية",
      "التقارير البحثية": "تقارير بحثية",
      "تقارير بحثية": "تقارير بحثية",
      "مراجعات الكتب": "مراجعات كتب",
      "مراجعات كتب": "مراجعات كتب",
      "الإصدارات الخاصة": "إصدارات خاصة",
      "إصدارات خاصة": "إصدارات خاصة"
    };
    return aliases[cleaned] || cleaned;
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

  // 1. التصفية بالتبويبات والبحث الفوري + ترقيم الصفحات
  function applyFilterAndPagination(resetPage = false) {
    if (resetPage) currentPage = 1;

    const cards = getCards();
    const searchTerm = qInput ? qInput.value.trim().toLowerCase() : '';
    const activeCat = normalizeCategory(currentCategory);
    const matchedCards = [];

    cards.forEach((card) => {
      const cardCat = normalizeCategory(card.dataset.cat || '');
      const textContent = card.textContent.toLowerCase();

      const matchesCategory = (activeCat === 'all' || cardCat === activeCat);
      const matchesSearch = (!searchTerm || textContent.includes(searchTerm));
      const isMatch = matchesCategory && matchesSearch;

      card.classList.toggle('filtered-out', !isMatch);
      if (isMatch) {
        matchedCards.push(card);
      } else {
        card.hidden = true;
      }
    });

    if (emptyMsg) {
      emptyMsg.hidden = matchedCards.length > 0;
    }

    if (!pagerContainer) {
      matchedCards.forEach((card, index) => {
        card.hidden = false;
        revealCard(card, index);
      });
      return;
    }

    const totalPages = Math.ceil(matchedCards.length / cardsPerPage) || 1;
    if (currentPage > totalPages) currentPage = totalPages;

    if (totalPages <= 1) {
      pagerContainer.innerHTML = '';
      matchedCards.forEach((card, index) => {
        card.hidden = false;
        revealCard(card, index);
      });
      return;
    }

    let html = `<button type="button" class="prev-btn" ${currentPage === 1 ? 'disabled style="opacity:0.5"' : ''} aria-label="السابق">‹</button>`;

    for (let i = 1; i <= totalPages; i++) {
      if (i === 1 || i === totalPages || (i >= currentPage - 1 && i <= currentPage + 1)) {
        html += `<button type="button" class="${i === currentPage ? 'on' : ''}" data-page="${i}">${i}</button>`;
      } else if (i === currentPage - 2 || i === currentPage + 2) {
        html += `<span>…</span>`;
      }
    }

    html += `<button type="button" class="next-btn" ${currentPage === totalPages ? 'disabled style="opacity:0.5"' : ''} aria-label="التالي">›</button>`;
    pagerContainer.innerHTML = html;

    const start = (currentPage - 1) * cardsPerPage;
    const end = start + cardsPerPage;

    matchedCards.forEach((card, index) => {
      const inCurrentPage = index >= start && index < end;
      card.hidden = !inCurrentPage;
      if (inCurrentPage) {
        revealCard(card, index);
      }
    });

    pagerContainer.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.classList.contains('prev-btn') && currentPage > 1) {
          currentPage--;
        } else if (btn.classList.contains('next-btn') && currentPage < totalPages) {
          currentPage++;
        } else if (btn.dataset.page) {
          currentPage = parseInt(btn.dataset.page, 10);
        }
        applyFilterAndPagination(false);
        window.scrollTo({ top: 300, behavior: 'smooth' });
      });
    });
  }

  function revealCard(card, index) {
    card.style.transitionDelay = `${(index % 3) * 0.08}s`;
    card.classList.remove('is-visible');
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        card.classList.add('is-visible');
      });
    });
  }

  function bindTabsAndSearch() {
    getTabs().forEach((tab) => {
      if (tab.dataset.bound === '1') return;
      tab.dataset.bound = '1';
      tab.addEventListener('click', function () {
        getTabs().forEach((t) => t.classList.remove('on'));
        this.classList.add('on');
        currentCategory = normalizeCategory(this.dataset.f || 'all');
        applyFilterAndPagination(true);
      });
    });

    if (qInput && qInput.dataset.bound !== '1') {
      qInput.dataset.bound = '1';
      qInput.addEventListener('input', () => applyFilterAndPagination(true));
    }

    if (searchForm && searchForm.dataset.bound !== '1') {
      searchForm.dataset.bound = '1';
      searchForm.addEventListener('submit', function (e) {
        e.preventDefault();
        applyFilterAndPagination(true);
      });
    }
  }

  // 2. نافذة قراءة الدراسة الكاملة
  function openResearchReader(dataObj) {
    const dialog = document.getElementById("researchReaderDialog");
    if (!dialog) {
      if (dataObj && dataObj.pdfUrl) {
        window.open(dataObj.pdfUrl, "_blank", "noopener");
      }
      return;
    }

    const metaTop = document.getElementById("rReaderMetaTop");
    const titleEl = document.getElementById("rReaderTitle");
    const infoEl = document.getElementById("rReaderInfo");
    const coverWrap = document.getElementById("rReaderCoverWrap");
    const bodyEl = document.getElementById("rReaderBody");
    const pdfWrap = document.getElementById("rReaderPdfWrap");

    if (metaTop) {
      metaTop.innerHTML = `<span class="r-tag">${escapeText(dataObj.category || "دراسات بحثية")}</span>`;
    }
    if (titleEl) titleEl.textContent = dataObj.title || "";
    if (infoEl) {
      infoEl.innerHTML =
        `<span>الباحث: ${escapeText(dataObj.author || "هيئة التحرير")}</span>` +
        `<span>التاريخ: ${escapeText(dataObj.dateText || "")}</span>` +
        (dataObj.readTime ? `<span>${escapeText(dataObj.readTime)}</span>` : "");
    }
    if (coverWrap) {
      coverWrap.innerHTML = dataObj.cover
        ? `<img src="${escapeText(dataObj.cover)}" alt="${escapeText(dataObj.title)}">`
        : "";
    }
    if (bodyEl) {
      bodyEl.innerHTML =
        dataObj.bodyHtml || `<p>${escapeText(dataObj.excerpt || "لا يوجد نص إضافي لهذه الدراسة.")}</p>`;
    }
    if (pdfWrap) {
      pdfWrap.innerHTML = dataObj.pdfUrl
        ? `<a href="${escapeText(dataObj.pdfUrl)}" target="_blank" rel="noopener" class="r-more">فتح / تحميل ملف PDF ↗</a>`
        : "";
    }

    if (typeof dialog.showModal === "function") {
      dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
  }

  document.addEventListener("click", function (e) {
    const closeBtn = e.target.closest("#closeResearchReader");
    const dialog = document.getElementById("researchReaderDialog");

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

    const trigger = e.target.closest(".r-card .r-more, .r-card h3 a");
    if (!trigger) return;

    const card = trigger.closest(".r-card");
    const postId = card ? card.getAttribute("data-post-id") : "";
    const loadedMap = window._loadedResearchMap || {};

    if (postId && loadedMap[postId]) {
      e.preventDefault();
      openResearchReader(loadedMap[postId]);
      return;
    }

    if (card) {
      const titleEl = card.querySelector("h3");
      const imgEl = card.querySelector("img");
      const pEl = card.querySelector("p");
      const hasDialog = !!document.getElementById("researchReaderDialog");
      if (hasDialog) {
        e.preventDefault();
        openResearchReader({
          title: titleEl ? titleEl.textContent.trim() : "دراسة",
          category: card.dataset.cat || "دراسات بحثية",
          author: "هيئة التحرير",
          dateText: "",
          readTime: "",
          cover: imgEl ? imgEl.getAttribute("src") : "",
          excerpt: pEl ? pEl.textContent.trim() : "",
          bodyHtml: pEl ? `<p>${escapeText(pEl.textContent.trim())}</p>` : ""
        });
      }
    }
  });

  // 3. زر المشاركة والنسخ
  const shareBtn = document.getElementById('shareBtn');
  if (shareBtn) {
    shareBtn.addEventListener('click', function () {
      const spanLabel = this.querySelector('span');
      const originalText = spanLabel ? spanLabel.textContent : 'مشاركة';

      if (navigator.share) {
        navigator.share({
          title: document.title,
          url: window.location.href
        }).catch(() => {});
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(window.location.href).then(() => {
          if (spanLabel) {
            spanLabel.textContent = 'تم نسخ الرابط';
            setTimeout(() => {
              spanLabel.textContent = originalText;
            }, 2500);
          }
        });
      }
    });
  }

  // 4. حركة الظهور التصاعدي عند التمرير (Fade-Up Scroll Reveal)
  function initScrollReveal() {
    const revealTargets = document.querySelectorAll(
      '.r-toolbar, .r-featured, .r-tabs, .r-card, .r-pager'
    );

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      revealTargets.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    revealTargets.forEach((el) => el.classList.add('reveal-up'));

    if (!('IntersectionObserver' in window)) {
      revealTargets.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    if (!researchObserver) {
      researchObserver = new IntersectionObserver(
        (entries, obs) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              obs.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.1, rootMargin: '0px 0px -25px 0px' }
      );
    }

    revealTargets.forEach((el) => {
      if (!el.classList.contains('is-visible')) {
        researchObserver.observe(el);
      }
    });
  }

  // 5. تأثير الهيدر الزجاجي عند التمرير
  const header = document.querySelector('header');
  if (header) {
    window.addEventListener('scroll', function () {
      if (window.scrollY > 30) {
        header.classList.add('scrolled');
      } else {
        header.classList.remove('scrolled');
      }
    }, { passive: true });
  }

  // 6. محاكي حركة الغبار والخلفية
  const cv = document.getElementById('dust');
  if (cv && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const ctx = cv.getContext('2d');
    let W, H, dpr = Math.min(window.devicePixelRatio || 1, 2);
    let particles = [], running = true;
    const isMobile = window.innerWidth < 700;

    function resizeCanvas() {
      W = cv.clientWidth;
      H = cv.clientHeight;
      cv.width = W * dpr;
      cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function randomRange(min, max) {
      return min + Math.random() * (max - min);
    }

    function createParticle(type) {
      if (type === 'fog') {
        return {
          t: 'fog',
          x: randomRange(-100, W),
          y: randomRange(H * 0.45, H * 1.05),
          r: randomRange(70, 170),
          vx: randomRange(0.15, 0.45),
          a: randomRange(0.05, 0.11),
          ph: randomRange(0, 6.28),
          sw: randomRange(0.2, 0.6)
        };
      }
      return {
        t: 'grain',
        x: randomRange(0, W),
        y: randomRange(H * 0.2, H),
        r: randomRange(0.6, 2.2),
        vx: randomRange(0.6, 1.8),
        a: randomRange(0.25, 0.6),
        ph: randomRange(0, 6.28),
        sw: randomRange(0.3, 0.9)
      };
    }

    function initParticles() {
      particles = [];
      const fogCount = isMobile ? 8 : 16;
      const grainCount = isMobile ? 25 : 60;
      for (let i = 0; i < fogCount; i++) particles.push(createParticle('fog'));
      for (let j = 0; j < grainCount; j++) particles.push(createParticle('grain'));
    }

    let lastTime = 0;
    function renderFrame(timestamp) {
      if (!running) return;
      const dt = Math.min((timestamp - lastTime) / 16.7 || 1, 3);
      lastTime = timestamp;

      ctx.clearRect(0, 0, W, H);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.ph += 0.01 * dt;
        const currentY = p.y + Math.sin(p.ph) * p.sw * 8;

        if (p.x - p.r > W) {
          p.x = -p.r;
          p.y = (p.t === 'fog') ? randomRange(H * 0.45, H * 1.05) : randomRange(H * 0.2, H);
        }

        if (p.t === 'fog') {
          const grad = ctx.createRadialGradient(p.x, currentY, 0, p.x, currentY, p.r);
          grad.addColorStop(0, 'rgba(206,182,142,' + p.a + ')');
          grad.addColorStop(1, 'rgba(206,182,142,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.ellipse(p.x, currentY, p.r * 1.6, p.r * 0.7, 0, 0, 6.283);
          ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(225,200,160,' + p.a + ')';
          ctx.beginPath();
          ctx.arc(p.x, currentY, p.r, 0, 6.283);
          ctx.fill();
        }
      }
      requestAnimationFrame(renderFrame);
    }

    resizeCanvas();
    initParticles();
    requestAnimationFrame(renderFrame);

    window.addEventListener('resize', () => {
      resizeCanvas();
      initParticles();
    });

    document.addEventListener('visibilitychange', () => {
      running = !document.hidden;
      if (running) {
        lastTime = performance.now();
        requestAnimationFrame(renderFrame);
      }
    });
  }

  // 7. جلب الأبحاث والدراسات المنشورة من Supabase
  async function fetchResearchPosts() {
    if (!window.supabase || typeof window.supabase.createClient !== "function") return;

    const supabaseClient = window._almaawaDb || (window._almaawaDb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY));
    const { data, error } = await supabaseClient
      .from("posts")
      .select("*")
      .eq("type", "research")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("خطأ في جلب الأبحاث والدراسات:", error);
      return;
    }

    const publishedPosts = (data || []).filter((post) => getPostStatus(post) === "published");
    const container =
      document.getElementById("grid") ||
      document.getElementById("research-container") ||
      document.querySelector(".r-grid");

    if (!container || publishedPosts.length === 0) return;

    window._loadedResearchMap = window._loadedResearchMap || {};

    const htmlCards = publishedPosts.map((post) => {
      const meta = post.meta || {};
      const cover = meta.cover_image || post.cover_image || "images/r-feat.jpg";
      const author = meta.author || post.author || "هيئة التحرير";
      const rawCat = meta.category || meta.sub_category || "دراسات بحثية";
      const normalizedCat = normalizeCategory(rawCat);
      const dateText = meta.date_label || formatArabicDate(post.publish_at || post.created_at);
      const rawBody = meta.content || post.content || "";
      const excerpt = meta.excerpt || post.excerpt || stripHtml(rawBody).slice(0, 150);
      const plainBody = stripHtml(rawBody || excerpt);
      const readTime = formatCustomReadTime(meta.read_time || meta.readTime || post.read_time, plainBody);
      const pdfUrl = meta.pdf_url || post.pdf_url || "";
      const bodyHtml = rawBody || (excerpt ? `<p>${escapeText(excerpt)}</p>` : "");

      window._loadedResearchMap[String(post.id)] = {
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

      return `
        <article class="r-card" data-cat="${escapeText(normalizedCat)}" data-post-id="${escapeText(post.id)}">
          <div class="r-thumb">
            <img src="${escapeText(cover)}" alt="${escapeText(post.title)}">
            <span class="r-tag">${escapeText(rawCat)}</span>
          </div>
          <div class="r-body">
            <h3><a href="#research-${escapeText(post.id)}">${escapeText(post.title)}</a></h3>
            <p class="r-author">(${escapeText(author)})</p>
            <div class="r-meta">
              <span><svg class="r-ic"><use href="#i-cal"/></svg>${escapeText(dateText)}</span>
              <i>•</i>
              <span><svg class="r-ic"><use href="#i-clock"/></svg>${escapeText(readTime)}</span>
            </div>
            <a class="r-more" href="#research-${escapeText(post.id)}">اقرأ المزيد ←</a>
          </div>
        </article>
      `;
    }).join("");

    container.insertAdjacentHTML("afterbegin", htmlCards);

    bindTabsAndSearch();
    initScrollReveal();
    applyFilterAndPagination(true);
  }

  document.addEventListener("DOMContentLoaded", function () {
    bindTabsAndSearch();
    initScrollReveal();
    applyFilterAndPagination(true);
    fetchResearchPosts();
  });
})();