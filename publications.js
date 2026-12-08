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

  // نافذة معاينة تفاصيل العدد أو الكتاب
  const dialog = document.getElementById("pubDialog");
  const closeBtn = document.getElementById("closePubDialog");
  const dlgBadge = document.getElementById("dlgBadge");
  const dlgTitle = document.getElementById("dlgTitle");
  const dlgMeta = document.getElementById("dlgMeta");
  const dlgCover = document.getElementById("dlgCover");
  const dlgDesc = document.getElementById("dlgDesc");

  document.querySelectorAll(".js-open-item").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      if (!dialog) return;
      dlgBadge.textContent = btn.dataset.badge || "";
      dlgTitle.textContent = btn.dataset.title || "";
      dlgMeta.textContent = btn.dataset.meta || "";
      dlgCover.innerHTML = btn.dataset.img ? `<img src="${btn.dataset.img}" alt="${btn.dataset.title || ""}">` : "";
      dlgDesc.textContent = btn.dataset.desc || "";
      dialog.showModal();
    });
  });

  closeBtn?.addEventListener("click", () => dialog?.close());
  dialog?.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });
});

