// ===== تمييز القسم الحالي في الروابط أثناء التمرير =====
(function(){
  var tabs=[].slice.call(document.querySelectorAll('.b-tab'));
  function setOn(id){tabs.forEach(function(t){t.classList.toggle('on',t.dataset.id===id)});}
  tabs.forEach(function(t){t.addEventListener('click',function(){setOn(t.dataset.id)});});
  if(!('IntersectionObserver' in window))return;
  var io=new IntersectionObserver(function(es){
    es.forEach(function(e){if(e.isIntersecting)setOn(e.target.id);});
  },{rootMargin:'-30% 0px -60% 0px'});
  tabs.forEach(function(t){var el=document.getElementById(t.dataset.id);if(el)io.observe(el);});
})();

// ===== نموذج تقديم مادة (واجهة فقط – اربطه بالخادم/البريد لاحقاً) =====
(function(){
  var form=document.getElementById('submitForm'),file=document.getElementById('file'),
      fname=document.getElementById('fileName'),note=document.getElementById('note'),
      def=fname.textContent;
  file.addEventListener('change',function(){fname.textContent=file.files[0]?file.files[0].name:def;});
  form.addEventListener('submit',function(e){
    e.preventDefault();
    var ok=true;
    [].slice.call(form.querySelectorAll('[required]')).forEach(function(f){
      var bad=!f.value.trim()||(f.type==='email'&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.value));
      f.closest('.b-field').classList.toggle('err',bad);if(bad)ok=false;
    });
    if(!ok){note.className='b-note';note.textContent='يرجى تعبئة الحقول المطلوبة (*).';return;}
    // TODO: أرسل البيانات (FormData) إلى الخادم ليصل الطلب إلى فريق التحرير
    note.className='b-note ok';note.textContent='تم استلام طلبك، وسيراجعه فريق التحرير.';
    form.querySelector('.b-submit').disabled=true;
  });
})();


/* ===== تفعيل التأثير الزجاجي للهيدر ===== */
(function () {
  const siteHeader = document.querySelector('header');

  if (!siteHeader) return;

  function updateHeader() {
    if (window.scrollY > 40) {
      siteHeader.classList.add('scrolled');
    } else {
      siteHeader.classList.remove('scrolled');
    }
  }

  window.addEventListener('scroll', updateHeader, { passive: true });

  // فحص حالة الصفحة عند التحميل
  updateHeader();
})();


const SUPABASE_URL = "https://rdteboxckawtenslcpim.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_VR4vQCCWNurO9YqESUK0KQ_cP0MAOZT";
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// دالة لجلب المقالات المنشورة وعرضها في الصفحة
async function fetchArticles() {
  const { data, error } = await db
    .from("posts")
    .select("*")
    .eq("type", "article") // هنا تحددين نوع المحتوى حسب الصفحة (research للأبحاث، article للمقالات...)
    .eq("status", "published")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("خطأ في جلب المقالات:", error);
    return;
  }

  // استبدلي 'articles-container' بـ id الحاوية التي تعرضين فيها البطاقات في HTML
  const container = document.getElementById("articles-container");
  if (!container || data.length === 0) return;

  container.innerHTML = data.map(post => `
    <article class="card">
      <img src="${post.cover_image || 'images/default.jpg'}" alt="${post.title}">
      <h3>${post.title}</h3>
      <p>${post.excerpt || ''}</p>
      <span>الكاتب: ${post.author || 'هيئة التحرير'}</span>
    </article>
  `).join("");
}

window.addEventListener("DOMContentLoaded", fetchArticles);

(() => {
const membersCV = [
    {
      name: "د. علي طاهر الحمود",
      country: "العراق",
      role: "كاتب وأستاذ وباحث عراقي — المدير التنفيذي لمركز البيان وأستاذ مساعد في كلية الآداب بجامعة بغداد",
      avatar: "images/٧.png",
      bio: "كاتب وأستاذ وباحث عراقي، يشغل منصب المدير التنفيذي لمركز البيان، ويعمل أستاذاً مساعداً في كلية الآداب بجامعة بغداد.",
      tags: ["مركز البيان", "جامعة بغداد", "بحث وكتابة"]
    },
    {
      name: "أ. حسين سمير محمد",
      country: "العراق",
      role: "باحث دكتوراه في الأنثروبولوجيا — رئيس تحرير مجلة ترجيح المتخصصة في دراسات ما بعد الاستعمار",
      avatar: "images/٦.png",
      bio: "باحث دكتوراه في الأنثروبولوجيا ورئيس تحرير مجلة ترجيح المتخصصة في دراسات ما بعد الاستعمار، مهتم بالرؤية الأكاديمية النقدية والخبرة الميدانية في تحليل التحولات الثقافية والاجتماعية وتطوير السياسات العامة.",
      tags: ["الأنثروبولوجيا", "دراسات ما بعد الاستعمار", "السياسات العامة"]
    },
    {
      name: "د. حمادي ذيوب",
      country: "تونس",
      role: "أكاديمي وباحث — أستاذ في كلية الآداب والعلوم الإنسانية بصفاقس",
      avatar: "images/١.png",
      bio: "أكاديمي وباحث مختص في الحضارة والفكر الإسلامي وأصول الفقه، وأستاذ في كلية الآداب والعلوم الإنسانية بصفاقس.",
      tags: ["الحضارة والفكر الإسلامي", "أصول الفقه", "صفاقس"]
    },
    {
      name: "د. شريف الدين بن دوبه",
      country: "الجزائر",
      role: "باحث وأكاديمي مختص في الفلسفة — أستاذ في جامعة سعيدة، كلية العلوم الاجتماعية والإنسانية",
      avatar: "images/٣.png",
      bio: "باحث وأكاديمي مختص في الفلسفة، وأستاذ في جامعة سعيدة ضمن كلية العلوم الاجتماعية والإنسانية.",
      tags: ["الفلسفة", "جامعة سعيدة", "العلوم الاجتماعية والإنسانية"]
    },
    {
      name: "د. ليلى شمس الدين",
      country: "لبنان",
      role: "كاتبة وباحثة أكاديمية — أستاذة في الجامعة اللبنانية ومسؤولة الإعلام في مركز أبحاث معهد العلوم الاجتماعية",
      avatar: "images/٨.png",
      bio: "كاتبة وباحثة أكاديمية وأستاذة في الجامعة اللبنانية، وتشغل حالياً منصب مسؤولة الإعلام في مركز أبحاث معهد العلوم الاجتماعية فيها.",
      tags: ["الجامعة اللبنانية", "معهد العلوم الاجتماعية", "كتابة وبحث"]
    },
    {
      name: "د. فوزي العلوي",
      country: "تونس",
      role: "عميد كلية سابق في جامعة الزيتونة بتونس — رئيس مركز مسارات للدراسات الفلسفية والإنسانية",
      avatar: "images/٢.png",
      bio: "عميد كلية سابق في جامعة الزيتونة بتونس، ويرأس مركز مسارات للدراسات الفلسفية والإنسانية.",
      tags: ["جامعة الزيتونة", "الدراسات الفلسفية والإنسانية", "مركز مسارات"]
    },
    {
      name: "د. إسلام أوزكان",
      country: "تركيا",
      role: "أكاديمي وباحث — مدير أخبار سابق في قناة TRT العربية",
      avatar: "images/٤.png",
      bio: "أكاديمي وباحث شغل منصب مدير الأخبار في قناة TRT العربية، ويركز في تحليلاته على العلاقات الإقليمية والقضايا الجيوسياسية.",
      tags: ["TRT العربية", "العلاقات الإقليمية", "القضايا الجيوسياسية"]
    },
    {
      name: "الإعلامية رندلى جبور",
      country: "لبنان",
      role: "إعلامية وباحثة أكاديمية وناشطة سياسية — الجامعة الدولية اللبنانية وجامعة العلوم والفنون في لبنان (USAL)",
      avatar: "images/٥.png",
      bio: "إعلامية وباحثة أكاديمية وناشطة سياسية، تعمل في الجامعة الدولية اللبنانية وجامعة العلوم والفنون في لبنان (USAL).",
      tags: ["إعلام وبحث أكاديمي", "الجامعة الدولية اللبنانية", "USAL"]
    }
  ];

  const modal = document.getElementById("cvModal");
  const closeBtn = document.getElementById("cvClose");
  const avatarEl = document.getElementById("cvAvatar");
  const nameEl = document.getElementById("cvName");
  const countryEl = document.getElementById("cvCountry");
  const roleEl = document.getElementById("cvRole");
  const bioEl = document.getElementById("cvBio");
  const tagsEl = document.getElementById("cvTags");

  let lastTrigger = null;

  function openCV(index, triggerEl) {
    const data = membersCV[index];
    if (!data || !modal) return;

    lastTrigger = triggerEl || null;
    nameEl.textContent = data.name;
    countryEl.textContent = data.country;
    roleEl.textContent = data.role;
    bioEl.textContent = data.bio;

    if (data.avatar) {
      avatarEl.src = data.avatar;
      avatarEl.alt = data.name;
      avatarEl.style.display = "block";
    } else {
      avatarEl.style.display = "none";
    }

    tagsEl.innerHTML = "";
    (data.tags || []).forEach((tag) => {
      const span = document.createElement("span");
      span.className = "b-cv-tag";
      span.textContent = tag;
      tagsEl.appendChild(span);
    });

    modal.hidden = false;
    document.body.style.overflow = "hidden";
    closeBtn?.focus();
  }

  function closeCV() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = "";
    if (lastTrigger) {
      lastTrigger.focus();
      lastTrigger = null;
    }
  }

  document.querySelectorAll(".b-member-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.member);
      openCV(idx, btn);
    });
  });

  closeBtn?.addEventListener("click", closeCV);

  modal?.addEventListener("click", (e) => {
    if (e.target === modal) closeCV();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal && !modal.hidden) {
      closeCV();
    }
  });
})();

(() => {
  const targets = document.querySelectorAll(
    ".b-who, .b-pillar, .b-goals li, .b-board li, .b-form-card, .b-join"
  );

  if (!targets.length) return;

  // في حال كان المستخدم يفضل تقليل الحركة، نظهر كل شيء مباشرة
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    targets.forEach((el) => el.classList.add("is-visible"));
    return;
  }

  targets.forEach((el) => el.classList.add("b-reveal"));

  // تأخير خفيف جداً بين العناصر المتجاورة في نفس الصف
  document.querySelectorAll(".b-board li, .b-goals li").forEach((item, index) => {
    const step = index % 4;
    item.style.transitionDelay = `${step * 55}ms`;
  });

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
      rootMargin: "0px 0px -30px 0px"
    }
  );

  targets.forEach((el) => observer.observe(el));
})();