/**
 * DIA-YOUTH App Shell & State Management
 */
window.DiaYouthStore = (function () {
  const HISTORY_KEY = 'dia_youth_history_v1';
  const LATEST_KEY = 'dia_youth_latest_v1';

  const DEFAULT_HISTORY = [
    {
      id: 'seed-1',
      date: '17 Des 2026',
      age: 22,
      gender: 'Female',
      weight: 62,
      height: 167,
      bmi: 22.1,
      bmiCategory: 'Normal',
      hba1c: 5.3,
      glucose: 108,
      hypertension: 0,
      heartDisease: 0,
      smoking: 'never',
      prob: 28.4,
      tier: 'low',
      label: 'Risiko Rendah',
      color: '#10B981',
      badgeClass: 'dy-badge-low',
      icon: 'check_circle',
      summaryBoxClass: 'bg-risk-low-soft',
      summaryText: 'Profil metabolik Anda saat ini berada pada zona aman. Pertahankan pola hidup aktif untuk menjaga sensitivitas insulin.',
      recommendations: [
        'Pertahankan pola makan seimbang & kurangi minuman manis kemasan.',
        'Lanjutkan aktivitas fisik minimal 30 menit per hari.',
        'Cukupi hidrasi air putih dan cek ulang rutin tiap 6–12 bulan.'
      ],
      factors: [
        { name: 'Kadar HbA1c (5.3%)', status: 'Optimal', share: 6.2, barPercent: 22, color: '#10B981' },
        { name: 'Gula Darah Sewaktu (108 mg/dL)', status: 'Normal', share: 8.5, barPercent: 30, color: '#10B981' },
        { name: 'Indeks Massa Tubuh / BMI (22.1 kg/m²)', status: 'Ideal', share: 7.1, barPercent: 25, color: '#0D9488' },
        { name: 'Usia & Riwayat Gaya Hidup (22 thn · Non-Perokok)', status: 'Protektif', share: 6.6, barPercent: 18, color: '#0D9488' }
      ]
    },
    {
      id: 'seed-2',
      date: '14 Agu 2026',
      age: 22,
      gender: 'Female',
      weight: 64,
      height: 167,
      bmi: 22.8,
      hba1c: 5.5,
      glucose: 118,
      prob: 32.6,
      tier: 'moderate',
      label: 'Risiko Sedang',
      badgeClass: 'dy-badge-mod'
    },
    {
      id: 'seed-3',
      date: '03 Apr 2026',
      age: 22,
      gender: 'Female',
      weight: 64.5,
      height: 167,
      bmi: 23.1,
      hba1c: 5.6,
      glucose: 124,
      prob: 35.1,
      tier: 'moderate',
      label: 'Risiko Sedang',
      badgeClass: 'dy-badge-mod'
    },
    {
      id: 'seed-4',
      date: '12 Jan 2026',
      age: 21,
      gender: 'Female',
      weight: 62.5,
      height: 167,
      bmi: 22.4,
      hba1c: 5.2,
      glucose: 102,
      prob: 24.9,
      tier: 'low',
      label: 'Risiko Rendah',
      badgeClass: 'dy-badge-low'
    }
  ];

  function getHistory() {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    return DEFAULT_HISTORY;
  }

  function getGuestHistoryOnly() {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.filter((item) => !String(item.id || '').startsWith('seed-'));
        }
      }
    } catch (e) {}
    return [];
  }

  function saveResult(result) {
    try {
      localStorage.setItem(LATEST_KEY, JSON.stringify(result));
      const history = getHistory();
      history.unshift(result);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 20)));
      if (window.DiaYouthAuth && !window.DiaYouthAuth.isLoggedIn()) {
        window.DiaYouthAuth.markGuestCustomData();
      }
    } catch (e) {}
  }

  function getLatestResult() {
    try {
      const raw = localStorage.getItem(LATEST_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return DEFAULT_HISTORY[0];
  }

  function resetHistory() {
    try {
      localStorage.removeItem(HISTORY_KEY);
      localStorage.removeItem(LATEST_KEY);
      localStorage.removeItem('dia_youth_guest_has_custom_v1');
    } catch (e) {}
  }

  return { getHistory, getGuestHistoryOnly, saveResult, getLatestResult, resetHistory };
})();

// Global UI initialization
document.addEventListener('DOMContentLoaded', () => {
  const mobileBtn = document.getElementById('mobile-menu-btn');
  const sidebar = document.getElementById('sidebar-nav');
  if (mobileBtn && sidebar) {
    mobileBtn.addEventListener('click', () => {
      const isHidden = sidebar.classList.contains('d-none');
      sidebar.classList.toggle('d-none', !isHidden);
      mobileBtn.setAttribute('aria-expanded', String(isHidden));
    });
  }

  if (window.DiaYouthAuth) {
    window.DiaYouthAuth.renderSidebarAuthWidget();
  }

  if (window.bootstrap && bootstrap.Tooltip) {
    document.querySelectorAll('[data-bs-toggle="tooltip"]').forEach((el) => {
      new bootstrap.Tooltip(el);
    });
  }
});
