// ===== نوع الرسالة: الأزرار العلوية + الخيارات + القائمة المنسدلة تعمل معاً =====
(function(){
  var tabs=[].slice.call(document.querySelectorAll('.c-tab')),
      radios=[].slice.call(document.querySelectorAll('input[name="type"]')),
      topic=document.getElementById('topic'),card=document.getElementById('formcard');
  function setType(v,scroll){
    tabs.forEach(function(t){t.classList.toggle('on',t.dataset.type===v)});
    radios.forEach(function(r){r.checked=(r.value===v)});
    topic.value=v;
    if(scroll)card.scrollIntoView({behavior:'smooth',block:'start'});
  }
  tabs.forEach(function(t){t.addEventListener('click',function(){setType(t.dataset.type,true)});});
  radios.forEach(function(r){r.addEventListener('change',function(){setType(r.value,false)});});
  topic.addEventListener('change',function(){setType(topic.value,false)});
  setType('general',false);
})();

// ===== إرسال الرسالة (واجهة فقط – اربطها بالخادم/البريد لاحقاً) =====
(function(){
  var form=document.getElementById('contactForm'),note=document.getElementById('note');
  // توجيه كل نوع إلى الجهة المناسبة (عدّل العناوين عند ربط الخادم)
  var ROUTES={general:'info@almaawa.org',research:'research@almaawa.org',partner:'partnerships@almaawa.org',publish:'editorial@almaawa.org',media:'media@almaawa.org'};
  form.addEventListener('submit',function(e){
    e.preventDefault();
    var ok=true;
    [].slice.call(form.querySelectorAll('[required]')).forEach(function(f){
      var bad=!f.value.trim()||(f.type==='email'&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.value));
      f.closest('.c-field').classList.toggle('err',bad);if(bad)ok=false;
    });
    if(!ok){note.className='c-note bad';note.textContent='يرجى تعبئة الحقول المطلوبة (*).';return;}
    var data=new FormData(form);data.append('route',ROUTES[data.get('topic')]);
    // TODO: fetch('/api/contact',{method:'POST',body:data})
    note.className='c-note ok';note.textContent='تم استلام رسالتك وسنوجهها إلى الجهة المناسبة.';
    form.querySelector('.c-submit').disabled=true;
  });
})();

// ===== النشرة البريدية (واجهة فقط) =====
document.getElementById('newsForm').addEventListener('submit',function(e){
  e.preventDefault();var b=this.querySelector('button');b.textContent='شكراً لك';b.disabled=true;
});

/* ===== التأثير الزجاجي للهيدر عند التمرير ===== */
(function () {
  const header = document.querySelector('header');
  if (!header) return;

  function updateHeader() {
    header.classList.toggle('scrolled', window.scrollY > 40);
  }

  window.addEventListener('scroll', updateHeader, { passive: true });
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