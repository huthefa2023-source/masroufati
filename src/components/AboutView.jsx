export default function AboutView() {
  return (
    <main className="about-view">
      <div className="card about-hero">
        <div className="about-logo-big">
          <svg width="38" height="38" viewBox="0 0 24 24" fill="none">
            <rect x="2.5" y="5" width="19" height="14" rx="3.5" stroke="#ffffff" strokeWidth="2" />
            <path d="M15 12h6.5v3.5H15a1.75 1.75 0 0 1 0-3.5z" fill="#ccfbf1" />
            <path d="M6.5 9.5h5" stroke="#ccfbf1" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
        <h2>تطبيق مصروفاتي</h2>
        <span className="version-badge">الإصدار 1.0 • نظام محاسبي مبسط</span>
        <p>
          نظام ذكي وسريع لإدارة الحسابات الشخصية والتجارية، متابعة الدخل والخرج، وتفصيل المصادر والعملات مع تقارير احترافية فورية.
        </p>
      </div>

      <div className="card">
        <h3 className="how-title">كيف يعمل النظام؟</h3>
        <div className="how-list">
          <div className="how-item">
            <div className="how-num">1</div>
            <div>
              <strong>إدارة الحسابات بمرونة</strong>
              <p>أضف أي حساب واكتب نوعه وعملته يدوياً، أو اكتب اسم الحساب مباشرة عند تسجيل العملية ليُنشأ تلقائياً، مع إمكانية التعديل في أي وقت.</p>
            </div>
          </div>
          <div className="how-item">
            <div className="how-num">2</div>
            <div>
              <strong>المقترحات الذكية وخيار "أخرى"</strong>
              <p>حقل مدمج يتيح الاختيار من مصادرك السابقة أو كتابة مصدر جديد ليُحفظ كمقترح دائم.</p>
            </div>
          </div>
          <div className="how-item">
            <div className="how-num">3</div>
            <div>
              <strong>الداشبورد والتقارير التفصيلية</strong>
              <p>ملخص شامل لكل عملة على حدة، مع كشف حساب تفصيلي يعرض الرصيد التراكمي، الفلترة بالتاريخ، وتعديل أو حذف العمليات.</p>
            </div>
          </div>
          <div className="how-item">
            <div className="how-num">4</div>
            <div>
              <strong>التصدير والنسخ الاحتياطي</strong>
              <p>صدّر تقاريرك إلى Excel أو PDF وشاركها عبر واتساب، مع حفظ واستعادة نسخة احتياطية كاملة لبياناتك.</p>
            </div>
          </div>
        </div>
      </div>

      <div className="card dev-card">
        <span>تطوير وتصميم</span>
        <strong>صُمم هذا التطبيق بواسطة المهندس حذيفة اليوسفي</strong>
      </div>
    </main>
  );
}
