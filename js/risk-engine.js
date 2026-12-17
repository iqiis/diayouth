/**
 * DIA-YOUTH Risk Engine Module
 * Mendukung Mode Tamu (Guest) & Pengguna (User).
 * Mengirim Bearer token jika sudah login agar otomatis tersimpan ke MySQL.
 */
window.DiaYouthRisk = (function () {
  function calculateBMI(weightKg, heightCm) {
    const w = parseFloat(weightKg) || 62;
    const hCm = parseFloat(heightCm) || 167;
    const hM = hCm / 100;
    const bmi = w / (hM * hM);
    let category = 'Normal';
    let badgeClass = 'dy-badge-mint';

    if (bmi < 18.5) {
      category = 'Kurus';
      badgeClass = 'dy-badge-mod';
    } else if (bmi >= 25 && bmi < 30) {
      category = 'Berlebih';
      badgeClass = 'dy-badge-mod';
    } else if (bmi >= 30) {
      category = 'Obesitas';
      badgeClass = 'dy-badge-high';
    }

    return { value: bmi, formatted: bmi.toFixed(1), category, badgeClass };
  }

  function smokingLabel(val) {
    if (val === 'current') return 'Perokok Aktif';
    if (val === 'former') return 'Mantan Perokok';
    if (val === 'no_info') return 'Tidak Disebutkan';
    return 'Non-Perokok';
  }

  function mapSmokingToDataset(val) {
    if (val === 'no_info') return 'No Info';
    if (val === 'current' || val === 'former' || val === 'never') return val;
    return 'never';
  }

  function formatDateID(d) {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const day = String(d.getDate()).padStart(2, '0');
    return `${day} ${months[d.getMonth()]} ${d.getFullYear()}`;
  }

  function buildResultObject(input, probRaw, source, savedToDb = false) {
    const age = parseFloat(input.age) || 22;
    const gender = input.gender || 'Female';
    const weight = parseFloat(input.weight) || 62;
    const height = parseFloat(input.height) || 167;
    const bmiObj = calculateBMI(weight, height);
    const bmi = bmiObj.value;
    const hba1c = parseFloat(input.hba1c) || 5.3;
    const glucose = parseFloat(input.glucose) || 108;
    const hypertension = Number(input.hypertension) === 1 ? 1 : 0;
    const heartDisease = Number(input.heartDisease) === 1 ? 1 : 0;
    const smoking = input.smoking || 'never';

    const prob = Math.min(99.9, Math.max(0.1, Number(probRaw)));

    let tier = 'low';
    let label = 'Risiko Rendah';
    let color = '#10B981';
    let badgeClass = 'dy-badge-low';
    let icon = 'check_circle';
    let summaryBoxClass = 'bg-risk-low-soft';
    let summaryText = 'Profil metabolik Anda saat ini berada pada zona aman. Pertahankan pola hidup aktif untuk menjaga sensitivitas insulin.';
    let recommendations = [
      'Pertahankan pola makan seimbang & kurangi minuman manis kemasan.',
      'Lanjutkan aktivitas fisik minimal 30 menit per hari.',
      'Cukupi hidrasi air putih dan cek ulang rutin tiap 6–12 bulan.'
    ];

    if (prob >= 30 && prob < 70) {
      tier = 'moderate';
      label = 'Risiko Sedang';
      color = '#F59E0B';
      badgeClass = 'dy-badge-mod';
      icon = 'warning';
      summaryBoxClass = 'bg-risk-mod-soft';
      summaryText = 'Beberapa indikator mulai mendekati ambang perhatian. Modifikasi gaya hidup sekarang dapat menekan risiko secara signifikan.';
      recommendations = [
        'Batasi konsumsi gula tambahan harian (< 25 gram/hari) dan minuman boba/soda.',
        'Rutinkan olahraga kardio + latihan beban 150 menit per minggu.',
        'Jadwalkan pemeriksaan gula darah puasa ulang dalam 3 bulan ke depan.'
      ];
    } else if (prob >= 70) {
      tier = 'high';
      label = 'Risiko Tinggi';
      color = '#EF4444';
      badgeClass = 'dy-badge-high';
      icon = 'error';
      summaryBoxClass = 'bg-risk-high-soft';
      summaryText = 'Probabilitas risiko cukup tinggi berdasarkan parameter klinis Anda. Disarankan segera melakukan konfirmasi medis resmi.';
      recommendations = [
        'Segera konsultasikan hasil ini ke fasilitas kesehatan atau klinik kampus terdekat.',
        'Lakukan cek laboratorium resmi (HbA1c & gula darah puasa) untuk konfirmasi medis.',
        'Hentikan minuman manis tinggi kalori dan atur pola makan indeks glikemik rendah.'
      ];
    }

    const hba1cImpact = Math.max(2, (hba1c - 4.5) * 8);
    const glucoseImpact = Math.max(2, (glucose - 75) * 0.22);
    const bmiImpact = Math.max(2, (bmi - 18) * 1.4);
    const lifestyleImpact = 4 + (hypertension * 6) + (heartDisease * 6) + (smoking === 'current' ? 5 : smoking === 'former' ? 2.5 : 0) + Math.max(0, (age - 20) * 0.35);
    const totalImpact = hba1cImpact + glucoseImpact + bmiImpact + lifestyleImpact;
    const toShare = (val) => ((val / totalImpact) * prob).toFixed(1);

    return {
      id: 'tes-' + Date.now(),
      date: formatDateID(new Date()),
      source: source || 'local_fallback',
      saved_to_db: Boolean(savedToDb),
      age,
      gender,
      weight,
      height,
      bmi: Number(bmiObj.formatted),
      bmiCategory: bmiObj.category,
      hba1c,
      glucose,
      hypertension,
      heartDisease,
      smoking,
      prob: Number(prob.toFixed(1)),
      tier,
      label,
      color,
      badgeClass,
      icon,
      summaryBoxClass,
      summaryText,
      recommendations,
      factors: [
        {
          name: `Kadar HbA1c (${hba1c.toFixed(1)}%)`,
          status: hba1c < 5.7 ? 'Optimal' : hba1c < 6.5 ? 'Waspada' : 'Tinggi',
          share: Number(toShare(hba1cImpact)),
          barPercent: Math.min(100, Math.round((hba1cImpact / totalImpact) * 140)),
          color: hba1c < 5.7 ? '#10B981' : hba1c < 6.5 ? '#F59E0B' : '#EF4444'
        },
        {
          name: `Gula Darah Sewaktu (${glucose} mg/dL)`,
          status: glucose < 140 ? 'Normal' : glucose < 200 ? 'Waspada' : 'Tinggi',
          share: Number(toShare(glucoseImpact)),
          barPercent: Math.min(100, Math.round((glucoseImpact / totalImpact) * 140)),
          color: glucose < 140 ? '#10B981' : glucose < 200 ? '#F59E0B' : '#EF4444'
        },
        {
          name: `Indeks Massa Tubuh / BMI (${bmiObj.formatted} kg/m²)`,
          status: bmiObj.category,
          share: Number(toShare(bmiImpact)),
          barPercent: Math.min(100, Math.round((bmiImpact / totalImpact) * 140)),
          color: bmi < 25 ? '#0D9488' : bmi < 30 ? '#F59E0B' : '#EF4444'
        },
        {
          name: `Usia & Riwayat Gaya Hidup (${age} thn · ${smokingLabel(smoking)})`,
          status: (hypertension || heartDisease || smoking === 'current') ? 'Perlu Perhatian' : 'Protektif',
          share: Number(toShare(lifestyleImpact)),
          barPercent: Math.min(100, Math.round((lifestyleImpact / totalImpact) * 140)),
          color: (hypertension || heartDisease || smoking === 'current') ? '#F59E0B' : '#0D9488'
        }
      ]
    };
  }

  function evaluateRiskLocal(input) {
    const age = parseFloat(input.age) || 22;
    const weight = parseFloat(input.weight) || 62;
    const height = parseFloat(input.height) || 167;
    const bmi = calculateBMI(weight, height).value;
    const hba1c = parseFloat(input.hba1c) || 5.3;
    const glucose = parseFloat(input.glucose) || 108;
    const hypertension = Number(input.hypertension) === 1 ? 1 : 0;
    const heartDisease = Number(input.heartDisease) === 1 ? 1 : 0;
    const smoking = input.smoking || 'never';

    let z = -6.2;
    z += (age - 20) * 0.04;
    z += Math.max(0, bmi - 22) * 0.14;
    z += (hba1c - 5.0) * 1.65;
    z += (glucose - 95) * 0.025;
    z += hypertension * 1.1;
    z += heartDisease * 1.2;
    if (smoking === 'current') z += 0.55;
    else if (smoking === 'former') z += 0.25;

    const prob = Math.min(98.5, Math.max(4.2, (1 / (1 + Math.exp(-z))) * 100));
    return buildResultObject(input, prob, 'local_fallback', false);
  }

  async function evaluateRisk(input) {
    const bmiObj = calculateBMI(input.weight, input.height);
    const payload = {
      gender: input.gender || 'Female',
      age: parseFloat(input.age) || 22,
      hypertension: Number(input.hypertension) === 1 ? 1 : 0,
      heart_disease: Number(input.heartDisease) === 1 ? 1 : 0,
      smoking_history: mapSmokingToDataset(input.smoking),
      bmi: Number(bmiObj.formatted),
      HbA1c_level: parseFloat(input.hba1c) || 5.3,
      blood_glucose_level: parseFloat(input.glucose) || 108,
      weight_kg: parseFloat(input.weight) || 62,
      height_cm: parseFloat(input.height) || 167
    };

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      const headers = window.DiaYouthAuth
        ? window.DiaYouthAuth.authHeaders()
        : { 'Content-Type': 'application/json' };

      const response = await fetch('/api/predict', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      return buildResultObject(input, data.probability, data.source || 'backend_model', data.saved_to_db);
    } catch (err) {
      return evaluateRiskLocal(input);
    }
  }

  return {
    calculateBMI,
    evaluateRisk,
    evaluateRiskLocal,
    smokingLabel
  };
})();
