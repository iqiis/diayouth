/**
 * Page Controller: index.html (Cek Risiko)
 */
document.addEventListener("DOMContentLoaded", () => {
  const usiaInput = document.getElementById("input-usia");
  const usiaDisplay = document.getElementById("usia-display");
  const genderInput = document.getElementById("input-gender");
  const weightInput = document.getElementById("input-weight");
  const heightInput = document.getElementById("input-height");
  const bmiBadge = document.getElementById("bmi-badge");
  const btnAnalyze = document.getElementById("btn-analyze");
  const btnPrint = document.getElementById("btn-print-summary");

  function refreshBMI() {
    const bmi = window.DiaYouthRisk.calculateBMI(
      weightInput.value,
      heightInput.value,
    );
    bmiBadge.textContent = `BMI: ${bmi.formatted} kg/m² (${bmi.category})`;
    bmiBadge.className = `font-mono-num ${bmi.badgeClass}`;
  }

  // Pre-fill default values when logged in as User
  if (window.DiaYouthAuth && window.DiaYouthAuth.isLoggedIn()) {
    const user = window.DiaYouthAuth.getUser();
    if (user) {
      if (user.default_age) {
        usiaInput.value = user.default_age;
        usiaDisplay.textContent = `${user.default_age} tahun`;
      }
      if (user.default_gender) genderInput.value = user.default_gender;
      if (user.default_weight_kg) weightInput.value = user.default_weight_kg;
      if (user.default_height_cm) heightInput.value = user.default_height_cm;
    }
  }

  usiaInput.addEventListener("input", () => {
    usiaDisplay.textContent = `${usiaInput.value} tahun`;
  });

  weightInput.addEventListener("input", refreshBMI);
  heightInput.addEventListener("input", refreshBMI);

  function renderResult(res) {
    const arcLen = 282.74;
    const offset = arcLen - (res.prob / 100) * arcLen;

    const gaugeArc = document.getElementById("gauge-arc");
    const riskPercent = document.getElementById("risk-percent");
    const badge = document.getElementById("result-badge");
    const badgeIcon = document.getElementById("result-badge-icon");
    const badgeText = document.getElementById("result-badge-text");
    const recList = document.getElementById("recommendations-list");

    riskPercent.textContent = `${res.prob.toFixed(1)}%`;
    gaugeArc.setAttribute("stroke-dashoffset", offset.toFixed(2));
    gaugeArc.setAttribute("stroke", res.color);

    badge.className = res.badgeClass;
    badgeIcon.textContent = res.icon;
    badgeText.textContent = res.label;

    const iconName =
      res.tier === "low"
        ? "check_small"
        : res.tier === "moderate"
          ? "priority_high"
          : "medical_information";
    const iconColor =
      res.tier === "low"
        ? "text-risk-low"
        : res.tier === "moderate"
          ? "text-risk-mod"
          : "text-risk-high";

    recList.innerHTML = res.recommendations
      .map(
        (text) => `
      <li class="d-flex align-items-start gap-2">
        <span class="material-symbols-outlined ${iconColor} flex-shrink-0 mt-1" style="font-size: 18px;" aria-hidden="true">${iconName}</span>
        <span>${text}</span>
      </li>
    `,
      )
      .join("");
  }

  function collectInput() {
    return {
      age: usiaInput.value,
      gender: genderInput.value,
      weight: weightInput.value,
      height: heightInput.value,
      hba1c: document.getElementById("input-hba1c").value,
      glucose: document.getElementById("input-glucose").value,
      hypertension:
        document.querySelector('input[name="hypertension"]:checked')?.value ||
        "0",
      heartDisease:
        document.querySelector('input[name="heart_disease"]:checked')?.value ||
        "0",
      smoking: document.getElementById("input-smoking").value,
    };
  }

  btnAnalyze.addEventListener("click", async () => {
    const originalHTML = btnAnalyze.innerHTML;
    btnAnalyze.disabled = true;
    btnAnalyze.innerHTML =
      '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span><span>Menganalisis...</span>';

    try {
      const result = await window.DiaYouthRisk.evaluateRisk(collectInput());
      window.DiaYouthStore.saveResult(result);
      renderResult(result);

      const savedAlert = document.getElementById("saved-feedback");
      if (savedAlert) {
        let storageMsg = "";
        if (result.saved_to_db) {
          storageMsg = "Hasil tersimpan permanen di akun Anda.";
        } else if (window.DiaYouthAuth && window.DiaYouthAuth.isLoggedIn()) {
          storageMsg = "Hasil tersimpan sementara di perangkat ini.";
        } else {
          storageMsg =
            'Mode Tamu: tersimpan sementara. <a href="login.html" class="fw-semibold text-decoration-underline">Masuk</a> untuk menyimpan riwayat.';
        }

        const sourceLabel =
          result.source === "backend_model"
            ? "Analisis selesai."
            : "Mode offline.";

        savedAlert.className =
          result.source === "backend_model"
            ? "alert alert-success py-2 px-3 small mb-0"
            : "alert alert-warning py-2 px-3 small mb-0";
        savedAlert.innerHTML = `<strong>${sourceLabel}</strong> ${storageMsg} <a href="hasil-analisis.html" class="fw-semibold text-decoration-underline ms-1">Detail →</a>`;
      }
    } finally {
      btnAnalyze.disabled = false;
      btnAnalyze.innerHTML = originalHTML;
    }
  });

  if (btnPrint) {
    const isLoggedIn = window.DiaYouthAuth && window.DiaYouthAuth.isLoggedIn();
    if (!isLoggedIn) {
      btnPrint.classList.add("btn-pdf-locked");
      btnPrint.title = "Masuk atau daftar akun untuk menyimpan PDF";
      btnPrint.innerHTML = `
        <span class="btn-pdf-text-blur">
          <span class="material-symbols-outlined" style="font-size: 18px;" aria-hidden="true">download</span>
          <span>Cetak / Simpan Ringkasan (.pdf)</span>
        </span>
        <span class="btn-pdf-lock-overlay">
          <span class="material-symbols-outlined" style="font-size: 20px;" aria-hidden="true">lock</span>
        </span>
      `;
      btnPrint.addEventListener("click", (e) => {
        e.preventDefault();
        if (
          confirm(
            "Fitur Simpan Ringkasan (.pdf) khusus untuk pengguna terdaftar. Masuk atau daftar sekarang?",
          )
        ) {
          window.location.href = "login.html";
        }
      });
    } else {
      btnPrint.addEventListener("click", () => window.print());
    }
  }

  refreshBMI();
});
