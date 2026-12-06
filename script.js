
/* تفعيل التأثير الزجاجي عند التمرير */
const siteHeader = document.querySelector('header');

window.addEventListener('scroll', () => {
  if (window.scrollY > 40) {
    siteHeader.classList.add('scrolled');
  } else {
    siteHeader.classList.remove('scrolled');
  }
});
const dust = document.querySelector('.dust-video');
if (dust) {
  dust.muted = true;
  dust.playbackRate = 0.5;   // 0.5 = نص السرعة، 0.3 أبطأ، 1 = طبيعي
  dust.play().catch(()=>{});
}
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

