/* =========================================================
   أرشيف المنشورات – مؤسسة المأوى للدراسات والإعلام
   مرتبط بجدول posts في Supabase مع نافذة قراءة مباشرة
   ========================================================= */

const ARCHIVE_CONFIG = {
  supabaseUrl: 'https://rdteboxckawtenslcpim.supabase.co',
  supabaseKey: 'sb_publishable_VR4vQCCWNurO9YqESUK0KQ_cP0MAOZT',
  pageSize: 12,
  fallbackImage: 'images/logo0.png',
  rememberView: true,
  syncUrl: true
};

const ARCHIVE_TYPES = {
  research: 'بحث ودراسة',
  article: 'مقال',
  dossier: 'ملف معرفي',
  book: 'كتاب / مكتبة',
  report: 'تقرير',
  dialogue: 'حوار وفعالية',
  event: 'فعالية',
  translation: 'ترجمة',
  announcement: 'إعلان'
};

const ARCHIVE_MONTHS = [
  'كانون الثاني',
  'شباط',
  'آذار',
  'نيسان',
  'أيار',
  'حزيران',
  'تموز',
  'آب',
  'أيلول',
  'تشرين الأول',
  'تشرين الثاني',
  'كانون الأول'
];

(function () {
  'use strict';

  const $ = id => document.getElementById(id);

  const elements = {
    stats: $('stats'),
    search: $('q'),
    searchForm: $('searchForm'),
    type: $('type'),
    sort: $('sort'),
    years: $('years'),
    list: $('list'),
    empty: $('empty'),
    more: $('more'),
    count: $('count'),
    view: document.querySelector('.ar-view'),
    header: document.querySelector('header')
  };

  if (!elements.list || !elements.stats) {
    console.warn('Archive: عناصر الصفحة غير مكتملة.');
    return;
  }

  let DATA = [];
  let ITEMS_MAP = {};

  let STATE = {
    query: '',
    type: '',
    year: '',
    sort: 'new',
    view: 'list',
    limit: ARCHIVE_CONFIG.pageSize
  };

  function arabicNumbers(value) {
    return String(value).replace(/[0-9]/g, digit =>
      '٠١٢٣٤٥٦٧٨٩'[Number(digit)]
    );
  }

  function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[char]);
  }

  function normalizeText(value) {
    return String(value ?? '')
      .toLowerCase()
      .normalize('NFKC')
      .replace(/[\u064B-\u065F\u0670]/g, '')
      .replace(/[أإآ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/[ـ]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function safeURL(value, fallback) {
    const url = String(value || fallback || '#').trim();
    if (/^(javascript|data|vbscript):/i.test(url)) {
      return '#';
    }
    return url;
  }

  function stripHtml(html) {
    const tmp = document.createElement('div');
    tmp.innerHTML = html || '';
    return (tmp.textContent || tmp.innerText || '').trim();
  }

  function getPostStatus(post) {
    const metaStatus = post && post.meta && post.meta.status
      ? String(post.meta.status).trim().toLowerCase()
      : '';
    if (metaStatus === 'approved' || metaStatus === 'publish' || metaStatus === 'published') {
      return 'published';
    }
    if (metaStatus) return metaStatus;

    if (post && post.status) {
      const colStatus = String(post.status).trim().toLowerCase();
      if (colStatus === 'approved' || colStatus === 'publish' || colStatus === 'published') {
        return 'published';
      }
      return colStatus;
    }

    return post && post.publish_at ? 'published' : 'draft';
  }

  function formatDate(date) {
    if (!(date instanceof Date) || isNaN(date)) {
      return { day: '—', month: '—', year: '—' };
    }
    return {
      day: arabicNumbers(date.getDate()),
      month: ARCHIVE_MONTHS[date.getMonth()],
      year: arabicNumbers(date.getFullYear())
    };
  }

  function formatFullArabicDate(date) {
    if (!(date instanceof Date) || isNaN(date.getTime())) return 'حديث';
    return new Intl.DateTimeFormat('ar-IQ', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(date);
  }

  function estimateMinutes(plainText, rawMin) {
    const num = Number(rawMin || 0);
    if (num > 0) return num;
    const words = String(plainText || '').trim().split(/\s+/).filter(Boolean).length;
    if (!words) return 0;
    return Math.max(2, Math.ceil(words / 180));
  }

  function normalizeItem(item) {
    const date = new Date(item.date || item.published_at || item.publish_at || item.created_at);
    const validDate = !isNaN(date.getTime());
    const rawContent = item.contentHtml || '';
    const plainContent = stripHtml(rawContent);
    const excerpt = item.excerpt || plainContent.slice(0, 150);

    return {
      id: item.id || '',
      title: item.title || 'منشور بدون عنوان',
      type: item.type || 'article',
      author: item.author || 'مؤسسة المأوى',
      date: validDate ? date : new Date(0),
      year: validDate ? date.getFullYear() : 0,
      min: estimateMinutes(plainContent || excerpt, item.min),
      cover: safeURL(item.cover || item.cover_url, ARCHIVE_CONFIG.fallbackImage),
      excerpt: excerpt,
      contentHtml: rawContent || (excerpt ? `<p>${escapeHTML(excerpt)}</p>` : ''),
      pdfUrl: item.pdfUrl ? safeURL(item.pdfUrl, '') : '',
      videoUrl: item.videoUrl ? safeURL(item.videoUrl, '') : '',
      keywords: Array.isArray(item.keywords)
        ? item.keywords.join(' ')
        : String(item.keywords || ''),
      url: '#archive-item-' + encodeURIComponent(String(item.id || ''))
    };
  }

  async function loadFromSupabase() {
    if (!ARCHIVE_CONFIG.supabaseUrl || !ARCHIVE_CONFIG.supabaseKey || !window.supabase) {
      return [];
    }

    const client = window._almaawaDb ||
      (window._almaawaDb = window.supabase.createClient(ARCHIVE_CONFIG.supabaseUrl, ARCHIVE_CONFIG.supabaseKey));

    const { data, error } = await client
      .from('posts')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(1000);

    if (error) {
      throw error;
    }

    return (data || [])
      .filter(post => getPostStatus(post) === 'published')
      .map(post => {
        const meta = post.meta || {};
        const rawBody = meta.content || post.content || '';
        const excerpt = meta.excerpt || post.excerpt || stripHtml(rawBody).slice(0, 150);

        return normalizeItem({
          id: post.id,
          title: post.title,
          type: post.type || 'article',
          author: meta.author || post.author || 'مؤسسة المأوى',
          date: post.publish_at || post.published_at || post.created_at,
          min: meta.read_time || meta.min || post.read_time || 0,
          cover: meta.cover_image || post.cover_image || ARCHIVE_CONFIG.fallbackImage,
          excerpt: excerpt,
          contentHtml: rawBody,
          pdfUrl: meta.pdf_url || post.pdf_url || '',
          videoUrl: meta.video_url || post.video_url || '',
          keywords: meta.keywords || meta.category || post.keywords || ''
        });
      });
  }

  async function loadData() {
    elements.list.innerHTML =
      '<p class="ar-empty">جارٍ تحميل أرشيف المنشورات...</p>';

    try {
      DATA = await loadFromSupabase();
    } catch (error) {
      console.error('Archive loading error:', error);
      DATA = [];
    }

    ITEMS_MAP = {};
    DATA.forEach(item => {
      if (item.id !== '') {
        ITEMS_MAP[String(item.id)] = item;
      }
    });

    buildArchive();
  }

  function openArchiveReader(item) {
    if (!item) return;
    const dialog = $('archiveReaderDialog');
    if (!dialog) {
      if (item.pdfUrl) window.open(item.pdfUrl, '_blank', 'noopener');
      return;
    }

    const typeEl = $('arReaderType');
    const titleEl = $('arReaderTitle');
    const infoEl = $('arReaderInfo');
    const coverWrap = $('arReaderCoverWrap');
    const bodyEl = $('arReaderBody');
    const linksWrap = $('arReaderLinksWrap');

    if (typeEl) {
      typeEl.textContent = ARCHIVE_TYPES[item.type] || item.type || 'منشور';
    }
    if (titleEl) {
      titleEl.textContent = item.title || '';
    }
    if (infoEl) {
      infoEl.innerHTML =
        `<span>الكاتب: ${escapeHTML(item.author)}</span>` +
        `<span>التاريخ: ${escapeHTML(formatFullArabicDate(item.date))}</span>` +
        (item.min > 0 ? `<span>${arabicNumbers(item.min)} دقائق قراءة</span>` : '');
    }
    if (coverWrap) {
      coverWrap.innerHTML = item.cover
        ? `<img src="${escapeHTML(item.cover)}" alt="${escapeHTML(item.title)}">`
        : '';
    }
    if (bodyEl) {
      bodyEl.innerHTML = item.contentHtml || `<p>${escapeHTML(item.excerpt)}</p>`;
    }
    if (linksWrap) {
      const btns = [];
      if (item.pdfUrl) {
        btns.push(`<a href="${escapeHTML(item.pdfUrl)}" target="_blank" rel="noopener" class="ar-reader-link">فتح / تحميل ملف PDF ↗</a>`);
      }
      if (item.videoUrl) {
        btns.push(`<a href="${escapeHTML(item.videoUrl)}" target="_blank" rel="noopener" class="ar-reader-link">مشاهدة الفيديو ↗</a>`);
      }
      linksWrap.innerHTML = btns.join(' ');
    }

    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  }

  function setupReaderModal() {
    document.addEventListener('click', function (event) {
      const closeBtn = event.target.closest('#closeArchiveReader');
      const dialog = $('archiveReaderDialog');

      if (closeBtn && dialog) {
        if (typeof dialog.close === 'function') dialog.close();
        else dialog.removeAttribute('open');
        return;
      }

      if (dialog && event.target === dialog) {
        if (typeof dialog.close === 'function') dialog.close();
        else dialog.removeAttribute('open');
        return;
      }

      const trigger = event.target.closest('.ar-go, .ar-main h3 a');
      if (!trigger) return;

      const row = trigger.closest('.ar-row');
      const itemId = row ? row.getAttribute('data-item-id') : '';
      if (itemId && ITEMS_MAP[itemId]) {
        event.preventDefault();
        openArchiveReader(ITEMS_MAP[itemId]);
      }
    });
  }

  function renderStats() {
    const types = new Set(DATA.map(item => item.type));

    const years = [
      ...new Set(
        DATA
          .filter(item => item.year)
          .map(item => item.year)
      )
    ].sort((a, b) => a - b);

    const latest = DATA
      .filter(item => item.year)
      .slice()
      .sort((a, b) => b.date - a.date)[0];

    const yearRange = years.length
      ? arabicNumbers(years[0]) + ' – ' + arabicNumbers(years[years.length - 1])
      : '—';

    const lastDate = latest ? formatDate(latest.date) : null;
    const lastAddition = lastDate ? lastDate.day + ' ' + lastDate.month : '—';

    const stats = [
      { number: arabicNumbers(DATA.length), label: 'إجمالي المنشورات' },
      { number: arabicNumbers(types.size), label: 'أنواع المحتوى' },
      { number: yearRange, label: 'سنوات النشر' },
      { number: lastAddition, label: 'آخر إضافة' }
    ];

    elements.stats.innerHTML = stats.map(stat => `
      <div class="ar-stat">
        <b>${escapeHTML(stat.number)}</b>
        <span>${escapeHTML(stat.label)}</span>
      </div>
    `).join('');
  }

  function renderTypeFilter() {
    const counts = {};
    DATA.forEach(item => {
      counts[item.type] = (counts[item.type] || 0) + 1;
    });

    const knownKeys = Object.keys(ARCHIVE_TYPES);
    const extraKeys = Object.keys(counts).filter(k => !knownKeys.includes(k));
    const allTypeKeys = knownKeys.concat(extraKeys).filter(type => counts[type]);

    const options = allTypeKeys.map(type => `
      <option value="${escapeHTML(type)}">
        ${escapeHTML(ARCHIVE_TYPES[type] || type)}
        (${arabicNumbers(counts[type])})
      </option>
    `).join('');

    elements.type.innerHTML = `
      <option value="">كل الأنواع (${arabicNumbers(DATA.length)})</option>
      ${options}
    `;

    elements.type.value = STATE.type;
  }

  function renderYears() {
    const years = {};
    DATA.forEach(item => {
      if (!item.year) return;
      years[item.year] = (years[item.year] || 0) + 1;
    });

    const sortedYears = Object.keys(years).sort((a, b) => Number(b) - Number(a));

    const buttons = sortedYears.map(year => `
      <button
        type="button"
        data-y="${escapeHTML(year)}"
        class="${STATE.year === year ? 'on' : ''}"
        aria-pressed="${STATE.year === year}"
      >
        ${arabicNumbers(year)}
        <small>${arabicNumbers(years[year])}</small>
      </button>
    `).join('');

    elements.years.innerHTML = `
      <button
        type="button"
        data-y=""
        class="${STATE.year === '' ? 'on' : ''}"
        aria-pressed="${STATE.year === ''}"
      >
        كل السنوات
      </button>
      ${buttons}
    `;
  }

  function readURLParams() {
    const params = new URLSearchParams(location.search);
    const query = params.get('q');
    const type = params.get('type');
    const year = params.get('year');
    const sort = params.get('sort');

    if (query) {
      STATE.query = query;
      elements.search.value = query;
    }
    if (type) {
      STATE.type = type;
    }
    if (year && /^\d{4}$/.test(year)) {
      STATE.year = year;
    }
    if (['new', 'old', 'title'].includes(sort)) {
      STATE.sort = sort;
    }
    elements.sort.value = STATE.sort;
  }

  function updateURL() {
    if (!ARCHIVE_CONFIG.syncUrl) return;
    const params = new URLSearchParams();
    if (STATE.query) params.set('q', STATE.query);
    if (STATE.type) params.set('type', STATE.type);
    if (STATE.year) params.set('year', STATE.year);
    if (STATE.sort !== 'new') params.set('sort', STATE.sort);

    const query = params.toString();
    const newURL = location.pathname + (query ? '?' + query : '') + location.hash;
    history.replaceState(null, '', newURL);
  }

  function getFilteredData() {
    const query = normalizeText(STATE.query);

    let results = DATA.filter(item => {
      if (STATE.type && item.type !== STATE.type) return false;
      if (STATE.year && String(item.year) !== STATE.year) return false;

      if (query) {
        const searchable = normalizeText([
          item.title,
          item.author,
          item.excerpt,
          item.keywords,
          ARCHIVE_TYPES[item.type] || item.type
        ].join(' '));
        if (!searchable.includes(query)) return false;
      }

      return true;
    });

    results.sort((a, b) => {
      if (STATE.sort === 'title') return a.title.localeCompare(b.title, 'ar');
      if (STATE.sort === 'old') return a.date - b.date;
      return b.date - a.date;
    });

    return results;
  }

  function renderItem(item) {
    const date = formatDate(item.date);
    const author = escapeHTML(item.author);
    const title = escapeHTML(item.title);
    const excerpt = escapeHTML(item.excerpt);
    const type = escapeHTML(ARCHIVE_TYPES[item.type] || item.type);
    const url = escapeHTML(item.url);
    const cover = escapeHTML(item.cover);

    const duration = item.min > 0
      ? `
        <span>
          <svg class="ar-ic"><use href="#i-clock"/></svg>
          ${arabicNumbers(item.min)}
          ${item.type === 'dialogue' || item.type === 'event' ? 'دقيقة' : 'دقيقة قراءة'}
        </span>
      `
      : '';

    return `
      <article class="ar-row" data-item-id="${escapeHTML(item.id)}">
        <div class="ar-date">
          <b>${date.day}</b>
          <span>${escapeHTML(date.month)}</span>
        </div>

        <div class="ar-thumb">
          <img src="${cover}" alt="${title}" loading="lazy">
        </div>

        <div class="ar-main">
          <span class="ar-tag">${type}</span>
          <h3><a href="${url}">${title}</a></h3>
          ${excerpt ? `<p>${excerpt}</p>` : ''}
          <div class="ar-meta">
            <span>
              <svg class="ar-ic"><use href="#i-user"/></svg>
              ${author}
            </span>
            ${duration}
          </div>
        </div>

        <a class="ar-go" href="${url}" aria-label="قراءة ${title}" title="قراءة المنشور">←</a>
      </article>
    `;
  }

  function renderGroups(items) {
    if (!items.length) return '';

    if (STATE.sort === 'title') {
      return `
        <section class="ar-group">
          <div class="ar-rows">${items.map(renderItem).join('')}</div>
        </section>
      `;
    }

    const groups = new Map();
    items.forEach(item => {
      const year = item.year || 'غير محدد';
      if (!groups.has(year)) groups.set(year, []);
      groups.get(year).push(item);
    });

    let html = '';
    groups.forEach((groupItems, year) => {
      const total = items.filter(item => String(item.year || 'غير محدد') === String(year)).length;
      html += `
        <section class="ar-group">
          <div class="ar-gh">
            <h2>${arabicNumbers(year)}</h2>
            <span>${arabicNumbers(total)} منشور</span>
          </div>
          <div class="ar-rows">${groupItems.map(renderItem).join('')}</div>
        </section>
      `;
    });

    return html;
  }

  function renderArchive() {
    const results = getFilteredData();
    const visible = results.slice(0, STATE.limit);

    elements.list.innerHTML = renderGroups(visible);
    elements.list.classList.toggle('is-grid', STATE.view === 'grid');
    elements.empty.hidden = results.length !== 0;
    elements.more.hidden = visible.length >= results.length;

    elements.count.textContent = results.length
      ? `يُعرض ${arabicNumbers(visible.length)} من ${arabicNumbers(results.length)}`
      : 'لا توجد نتائج';

    elements.list.setAttribute('aria-label', `عدد النتائج ${results.length}`);
    updateURL();
  }

  function setView(view) {
    if (!['list', 'grid'].includes(view)) return;
    STATE.view = view;

    if (elements.view) {
      elements.view.querySelectorAll('button').forEach(button => {
        const active = button.dataset.view === view;
        button.classList.toggle('on', active);
        button.setAttribute('aria-pressed', String(active));
      });
    }

    if (ARCHIVE_CONFIG.rememberView) {
      try {
        localStorage.setItem('almaawa_archive_view', view);
      } catch (error) {
        console.warn('تعذر حفظ طريقة العرض.');
      }
    }

    renderArchive();
  }

  function resetPagination() {
    STATE.limit = ARCHIVE_CONFIG.pageSize;
    renderArchive();
  }

  function setupSearch() {
    elements.search.addEventListener('input', function () {
      STATE.query = this.value;
      resetPagination();
    });

    elements.searchForm.addEventListener('submit', function (event) {
      event.preventDefault();
      STATE.query = elements.search.value;
      resetPagination();
    });

    elements.search.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        this.value = '';
        STATE.query = '';
        resetPagination();
      }
    });
  }

  function setupTypeFilter() {
    elements.type.addEventListener('change', function () {
      STATE.type = this.value;
      resetPagination();
    });
  }

  function setupYearFilter() {
    elements.years.addEventListener('click', function (event) {
      const button = event.target.closest('button[data-y]');
      if (!button) return;
      STATE.year = button.dataset.y;
      renderYears();
      resetPagination();
    });
  }

  function setupSort() {
    elements.sort.addEventListener('change', function () {
      STATE.sort = this.value;
      resetPagination();
    });
  }

  function setupView() {
    if (!elements.view) return;
    elements.view.addEventListener('click', function (event) {
      const button = event.target.closest('button[data-view]');
      if (!button) return;
      setView(button.dataset.view);
    });
  }

  function setupLoadMore() {
    elements.more.addEventListener('click', function () {
      STATE.limit += ARCHIVE_CONFIG.pageSize;
      renderArchive();
    });
  }

  elements.list.addEventListener('error', function (event) {
    if (event.target.tagName !== 'IMG') return;
    const img = event.target;
    if (img.dataset.fallbackUsed) return;
    img.dataset.fallbackUsed = 'true';
    img.src = ARCHIVE_CONFIG.fallbackImage;
  }, true);

  function setupGlassHeader() {
    const header = elements.header;
    if (!header) return;
    let ticking = false;

    function updateHeader() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        header.classList.toggle('scrolled', window.scrollY > 30);
        ticking = false;
      });
    }

    window.addEventListener('scroll', updateHeader, { passive: true });
    updateHeader();
  }

  function setupReveal() {
    if (!('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08 });

    function observeItems() {
      elements.list.querySelectorAll('.ar-row:not(.is-visible)').forEach(item => observer.observe(item));
    }

    observeItems();
    const mutationObserver = new MutationObserver(observeItems);
    mutationObserver.observe(elements.list, { childList: true, subtree: true });
  }

  function restoreView() {
    if (!ARCHIVE_CONFIG.rememberView) return;
    try {
      const saved = localStorage.getItem('almaawa_archive_view');
      if (saved === 'list' || saved === 'grid') {
        STATE.view = saved;
      }
    } catch (error) {
      STATE.view = 'list';
    }
  }

  let initializedEvents = false;

  function buildArchive() {
    readURLParams();
    restoreView();
    renderStats();
    renderTypeFilter();
    renderYears();

    if (elements.view) {
      elements.view.querySelectorAll('button').forEach(button => {
        const active = button.dataset.view === STATE.view;
        button.classList.toggle('on', active);
        button.setAttribute('aria-pressed', String(active));
      });
    }

    renderArchive();

    if (!initializedEvents) {
      initializedEvents = true;
      setupSearch();
      setupTypeFilter();
      setupYearFilter();
      setupSort();
      setupView();
      setupLoadMore();
      setupReaderModal();
      setupGlassHeader();
      setupReveal();
    }
  }

  loadData();
})();

function isLinkedToDossier(post) {
  const m = (post && post.meta) || {};
  const linkedId = String(m.dossier_id || (post && post.dossier_id) || "").trim();
  const linkedTitle = String(
    m.dossier_title || m.dossier || (post && post.dossier_title) || (post && post.dossier) || ""
  ).trim();
  return Boolean(linkedId || linkedTitle);
}

// عند فلترة المقالات المنشورة في صفحة المقالات:
const standaloneArticles = (posts || []).filter(function (post) {
  return post.type === "article" && !isLinkedToDossier(post);
});