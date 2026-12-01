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