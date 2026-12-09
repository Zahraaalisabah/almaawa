// ===== نوع الرسالة: الأزرار العلوية + الخيارات + القائمة المنسدلة تعمل معاً =====
(function () {
  var tabs = [].slice.call(document.querySelectorAll('.c-tab')),
      radios = [].slice.call(document.querySelectorAll('input[name="type"]')),
      topic = document.getElementById('topic'),
      card = document.getElementById('formcard');

  function setType(v, scroll) {
    tabs.forEach(function (t) { t.classList.toggle('on', t.dataset.type === v); });
    radios.forEach(function (r) { r.checked = (r.value === v); });
    if (topic) topic.value = v;
    if (scroll && card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  tabs.forEach(function (t) {
    t.addEventListener('click', function () { setType(t.dataset.type, true); });
  });
  radios.forEach(function (r) {
    r.addEventListener('change', function () { setType(r.value, false); });
  });
  topic?.addEventListener('change', function () { setType(topic.value, false); });

  setType('general', false);
})();

// ===== الاتصال بـ Supabase وحفظ الرسائل في جدول contact_messages =====
const CONTACT_SUPABASE_URL = "https://rdteboxckawtenslcpim.supabase.co";
const CONTACT_SUPABASE_ANON_KEY = "sb_publishable_VR4vQCCWNurO9YqESUK0KQ_cP0MAOZT";
const contactDb = window.supabase
  ? window.supabase.createClient(CONTACT_SUPABASE_URL, CONTACT_SUPABASE_ANON_KEY)
  : null;

const TOPIC_LABELS = {
  general: "استفسارات عامة",
  research: "التواصل البحثي",
  partner: "التعاون المؤسسي",
  publish: "التقديم للنشر",
  media: "الإعلام والفعاليات"
};

(function () {
  var form = document.getElementById('contactForm');
  var note = document.getElementById('note');
  if (!form) return;

  var submitBtn = form.querySelector('.c-submit');

  form.addEventListener('submit', async function (e) {
    e.preventDefault();

    var ok = true;
    [].slice.call(form.querySelectorAll('[required]')).forEach(function (f) {
      var bad = !f.value.trim() || (f.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.value));
      var fieldWrap = f.closest('.c-field');
      if (fieldWrap) fieldWrap.classList.toggle('err', bad);
      if (bad) ok = false;
    });

    if (!ok) {
      if (note) {
        note.className = 'c-note bad';
        note.textContent = 'يرجى تعبئة الحقول المطلوبة (*).';
      }
      return;
    }

    if (!contactDb) {
      if (note) {
        note.className = 'c-note bad';
        note.textContent = 'تعذّر الاتصال بقاعدة البيانات.';
      }
      return;
    }

    var formData = new FormData(form);
    var nameVal = String(formData.get('name') || '').trim();
    var emailVal = String(formData.get('email') || '').trim();
    var topicVal = String(formData.get('topic') || 'general').trim();
    var subjectVal = TOPIC_LABELS[topicVal] || topicVal;
    var messageVal = String(formData.get('message') || '').trim();

    if (submitBtn) submitBtn.disabled = true;
    if (note) {
      note.className = 'c-note';
      note.textContent = 'جارٍ إرسال الرسالة…';
    }

    try {
      const { error } = await contactDb
        .from('contact_messages')
        .insert([{
          name: nameVal,
          email: emailVal,
          subject: subjectVal,
          message: messageVal,
          is_read: false
        }]);

      if (error) throw error;

      if (note) {
        note.className = 'c-note ok';
        note.textContent = 'تم إرسال رسالتك بنجاح .';
      }
      form.reset();
      var currentRadio = form.querySelector('input[name="type"]:checked');
      if (document.getElementById('topic') && currentRadio) {
        document.getElementById('topic').value = currentRadio.value;
      }
    } catch (err) {
      console.error('خطأ في إرسال الرسالة:', err);
      if (note) {
        note.className = 'c-note bad';
        note.textContent = 'حدث خطأ أثناء إرسال الرسالة: ' + (err.message || '');
      }
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
})();

// ===== النشرة البريدية (إن وُجدت في الصفحة) =====
var newsFormEl = document.getElementById('newsForm');
if (newsFormEl) {
  newsFormEl.addEventListener('submit', function (e) {
    e.preventDefault();
    var b = this.querySelector('button');
    if (b) {
      b.textContent = 'شكراً لك';
      b.disabled = true;
    }
  });
}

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