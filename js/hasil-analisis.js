/**
 * Page Controller: hasil-analisis.html
 */
document.addEventListener('DOMContentLoaded', () => {
  const res = window.DiaYouthStore.getLatestResult();
  if (!res) return;

  const arcLen = 282.74;
  const offset = arcLen - (res.prob / 100) * arcLen;

  document.getElementById('res-date-badge').textContent = `Skrining Terakhir · ${res.date}`;
  document.getElementById('res-subtitle').textContent =
    `Rincian probabilitas diabetes berdasarkan profil klinis dan gaya hidup (${res.age} tahun · ${res.gender === 'Male' ? 'Laki-laki' : 'Perempuan'}).`;

  const gaugeArc = document.getElementById('res-gauge-arc');
  gaugeArc.setAttribute('stroke-dashoffset', offset.toFixed(2));
  gaugeArc.setAttribute('stroke', res.color || '#10B981');

  document.getElementById('res-percent').textContent = `${Number(res.prob).toFixed(1)}%`;

  const badge = document.getElementById('res-badge');
  badge.className = res.badgeClass || 'dy-badge-low';
  document.getElementById('res-badge-icon').textContent = res.icon || 'check_circle';
  document.getElementById('res-badge-text').textContent = res.label || 'Risiko Rendah';

  const summaryBox = document.getElementById('res-summary-box');
  summaryBox.className = `rounded-3 p-3 d-flex align-items-start gap-2 ${res.summaryBoxClass || 'bg-risk-low-soft'}`;
  document.getElementById('res-summary-text').textContent = res.summaryText || 'Profil metabolik Anda saat ini terpantau.';

  // Clinical reference cards
  document.getElementById('metric-hba1c').textContent = `${Number(res.hba1c).toFixed(1)}%`;
  const hba1cBadge = document.getElementById('metric-hba1c-badge');
  if (res.hba1c < 5.7) {
    hba1cBadge.className = 'dy-badge-low';
    hba1cBadge.textContent = 'Normal (<5.7%)';
  } else if (res.hba1c < 6.5) {
    hba1cBadge.className = 'dy-badge-mod';
    hba1cBadge.textContent = 'Prediabetes';
  } else {
    hba1cBadge.className = 'dy-badge-high';
    hba1cBadge.textContent = 'Tinggi (≥6.5%)';
  }

  document.getElementById('metric-glucose').textContent = `${res.glucose} mg/dL`;
  const glucBadge = document.getElementById('metric-glucose-badge');
  if (res.glucose < 140) {
    glucBadge.className = 'dy-badge-low';
    glucBadge.textContent = 'Aman (<140)';
  } else if (res.glucose < 200) {
    glucBadge.className = 'dy-badge-mod';
    glucBadge.textContent = 'Waspada';
  } else {
    glucBadge.className = 'dy-badge-high';
    glucBadge.textContent = 'Tinggi (≥200)';
  }

  document.getElementById('metric-bmi').textContent = `${Number(res.bmi).toFixed(1)} kg/m²`;
  const bmiBadge = document.getElementById('metric-bmi-badge');
  bmiBadge.textContent = res.bmiCategory || (res.bmi < 25 ? 'Ideal' : 'Perlu Atur');

  // Factor breakdown
  const factorsContainer = document.getElementById('res-factors-container');
  const factors = res.factors || [];
  if (factors.length > 0 && factorsContainer) {
    factorsContainer.innerHTML = factors.map((f) => `
      <div>
        <div class="d-flex justify-content-between align-items-center mb-1">
          <span class="fw-semibold small">${f.name}</span>
          <span class="font-mono-num small text-dy-muted">${f.status} · +${f.share}%</span>
        </div>
        <div class="dy-progress">
          <div class="dy-progress-bar" style="width: ${f.barPercent}%; background-color: ${f.color};"></div>
        </div>
      </div>
    `).join('');
  }
  
  const btnPrint = document.getElementById("btn-print-result");
  const isLoggedIn = window.DiaYouthAuth && window.DiaYouthAuth.isLoggedIn();

  if (btnPrint) {
    if (!isLoggedIn) {
      btnPrint.classList.add("btn-pdf-locked");
      btnPrint.title = "Masuk atau daftar akun untuk mengunduh PDF";
      btnPrint.innerHTML = `
        <span class="btn-pdf-text-blur">
          <span class="material-symbols-outlined" style="font-size: 18px;" aria-hidden="true">download</span>
          <span>Unduh Ringkasan (.pdf)</span>
        </span>
        <span class="btn-pdf-lock-overlay">
          <span class="material-symbols-outlined" style="font-size: 20px;" aria-hidden="true">lock</span>
        </span>
      `;

      btnPrint.addEventListener("click", (e) => {
        e.preventDefault();
        if (
          confirm(
            "Fitur Unduh Ringkasan (.pdf) khusus untuk pengguna terdaftar. Masuk atau daftar sekarang?",
          )
        ) {
          window.location.href = "login.html";
        }
      });
    } else {
      btnPrint.addEventListener("click", () => window.print());
    }
  }
});
