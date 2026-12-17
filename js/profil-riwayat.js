/**
 * Page Controller: profil-riwayat.html
 * - Mode Tamu (Guest): menampilkan Locked State (konten di-blur + ajakan login).
 * - Mode Pengguna (User): sinkron penuh ke MySQL (/api/screenings & /api/auth/profile).
 */
document.addEventListener("DOMContentLoaded", () => {
  const tbody = document.getElementById("history-table-body");
  const btnReset = document.getElementById("btn-reset-history");
  const guestBanner = document.getElementById("guest-banner");
  const editProfileBtn = document.getElementById("btn-edit-profile");
  const profileFormCard = document.getElementById("edit-profile-card");
  const profileForm = document.getElementById("edit-profile-form");
  const profileAlert = document.getElementById("profile-feedback");
  const storageNote = document.getElementById("stat-storage-note");

  const historyContainer = document.getElementById("history-container");
  const lockedOverlay = document.getElementById("locked-overlay");
  const sidebarLockIcon = document.getElementById("sidebar-lock-icon");

  const isLoggedIn = window.DiaYouthAuth && window.DiaYouthAuth.isLoggedIn();
  const user = isLoggedIn ? window.DiaYouthAuth.getUser() : null;

  function setLockedState(locked) {
    if (historyContainer) {
      historyContainer.classList.toggle("is-locked", locked);
    }
    if (lockedOverlay) {
      lockedOverlay.classList.toggle("d-none", !locked);
    }
    if (sidebarLockIcon) {
      sidebarLockIcon.classList.toggle("d-none", !locked);
    }
    if (guestBanner) {
      guestBanner.classList.add("d-none");
    }
  }

  function badgeClassForTier(tier) {
    if (tier === "high") return "dy-badge-high";
    if (tier === "moderate") return "dy-badge-mod";
    return "dy-badge-low";
  }

  function renderProfileHeader(currentUser, latest) {
    const avatar = document.getElementById("profile-avatar");
    const nameEl = document.getElementById("profile-name");
    const metaEl = document.getElementById("profile-meta");
    const roleBadge = document.getElementById("profile-role-badge");

    if (currentUser) {
      if (avatar)
        avatar.textContent = window.DiaYouthAuth.getInitials(currentUser.name);
      if (nameEl) nameEl.textContent = currentUser.name;
      if (roleBadge) {
        roleBadge.className = "dy-badge-mint ms-2";
        roleBadge.textContent = "Pengguna";
      }
      const bmi = window.DiaYouthRisk.calculateBMI(
        currentUser.default_weight_kg,
        currentUser.default_height_cm,
      );
      if (metaEl) {
        metaEl.textContent = `${currentUser.email} · ${currentUser.default_age} thn · ${currentUser.default_gender === "Male" ? "Laki-laki" : "Perempuan"} · ${currentUser.default_height_cm} cm / ${currentUser.default_weight_kg} kg (BMI ${bmi.formatted} kg/m²)`;
      }
    } else {
      if (avatar) avatar.textContent = "TM";
      if (nameEl) nameEl.textContent = "Pengunjung Tamu";
      if (roleBadge) {
        roleBadge.className = "dy-badge-mod ms-2";
        roleBadge.textContent = "Mode Tamu";
      }
      if (metaEl && latest) {
        metaEl.textContent = `Tanpa login · Data sementara di browser (${latest.age || 22} thn · BMI ${Number(latest.bmi).toFixed(1)} kg/m²)`;
      }
    }
  }

  function renderTableAndStats(history, fromDb) {
    const latest = history[0];
    const prev = history[1];

    if (latest) {
      document.getElementById("stat-latest-risk").textContent =
        `${Number(latest.prob).toFixed(1)}%`;
      document.getElementById("stat-latest-label").textContent =
        `Status: ${latest.label}`;
    } else {
      document.getElementById("stat-latest-risk").textContent = "-";
      document.getElementById("stat-latest-label").textContent =
        "Belum ada tes";
    }

    if (latest && prev) {
      const diff = Number(latest.prob) - Number(prev.prob);
      const sign = diff > 0 ? "+" : "";
      document.getElementById("stat-risk-delta").textContent =
        `${sign}${diff.toFixed(1)}%`;
      document.getElementById("stat-delta-desc").textContent =
        diff <= 0
          ? `Membaik sejak ${prev.date}`
          : `Meningkat sejak ${prev.date}`;
    } else {
      document.getElementById("stat-risk-delta").textContent = "0.0%";
      document.getElementById("stat-delta-desc").textContent =
        "Belum ada pembanding";
    }

    document.getElementById("stat-total-tests").textContent =
      `${history.length} Tes`;
    if (storageNote) {
      storageNote.textContent = fromDb
        ? "Tersinkron ke database MySQL"
        : "Tersimpan sementara di browser";
    }

    if (!history.length) {
      tbody.innerHTML =
        '<tr><td colspan="7" class="text-center text-dy-muted py-4">Belum ada riwayat tes skrining.</td></tr>';
      return;
    }

    tbody.innerHTML = history
      .map(
        (item) => `
      <tr>
        <td class="py-3 px-3">${item.date}</td>
        <td class="py-3 px-3 font-mono-num">${Number(item.bmi).toFixed(1)}</td>
        <td class="py-3 px-3 font-mono-num">${Number(item.hba1c).toFixed(1)}%</td>
        <td class="py-3 px-3 font-mono-num">${item.glucose} mg/dL</td>
        <td class="py-3 px-3 font-mono-num fw-semibold">${Number(item.prob).toFixed(1)}%</td>
        <td class="py-3 px-3">
          <span class="${item.badgeClass || badgeClassForTier(item.tier)}">${item.label}</span>
        </td>
        <td class="py-3 px-3 text-end">
          ${fromDb ? `<button type="button" class="btn btn-sm btn-outline-danger py-0 px-2 btn-del-row" data-id="${item.id}" title="Hapus riwayat">&times;</button>` : '<span class="text-dy-muted" style="font-size:0.72rem;">Lokal</span>'}
        </td>
      </tr>
    `,
      )
      .join("");

    if (fromDb) {
      tbody.querySelectorAll(".btn-del-row").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const id = btn.dataset.id;
          if (!confirm("Hapus catatan skrining ini dari database?")) return;
          const res = await fetch(`/api/screenings/${id}`, {
            method: "DELETE",
            headers: window.DiaYouthAuth.authHeaders(),
          });
          if (res.ok) loadHistory();
        });
      });
    }
  }

  async function loadHistory() {
    if (isLoggedIn) {
      setLockedState(false);
      if (editProfileBtn) editProfileBtn.classList.remove("d-none");
      renderProfileHeader(window.DiaYouthAuth.getUser(), null);
      try {
        const res = await fetch("/api/screenings", {
          headers: window.DiaYouthAuth.authHeaders(),
        });
        if (res.ok) {
          const data = await res.json();
          renderTableAndStats(data.screenings || [], true);
          return;
        }
      } catch (e) {}
    }

    // Mode Tamu: kunci halaman + tampilkan preview blur di belakangnya
    if (editProfileBtn) editProfileBtn.classList.add("d-none");
    const history = window.DiaYouthStore.getHistory();
    renderProfileHeader(null, history[0]);
    renderTableAndStats(history, false);
    setLockedState(true);
  }

  if (btnReset) {
    btnReset.addEventListener("click", async () => {
      if (isLoggedIn) {
        if (
          !confirm(
            "Hapus seluruh riwayat tes di database MySQL untuk akun ini?",
          )
        )
          return;
        const res = await fetch("/api/screenings", {
          method: "DELETE",
          headers: window.DiaYouthAuth.authHeaders(),
        });
        if (res.ok) loadHistory();
      } else {
        if (!confirm("Reset riwayat sementara di browser ke data contoh awal?"))
          return;
        window.DiaYouthStore.resetHistory();
        loadHistory();
      }
    });
  }

  if (editProfileBtn && profileFormCard && user) {
    editProfileBtn.addEventListener("click", () => {
      const current = window.DiaYouthAuth.getUser();
      document.getElementById("ep-name").value = current.name || "";
      document.getElementById("ep-age").value = current.default_age || 22;
      document.getElementById("ep-gender").value =
        current.default_gender || "Female";
      document.getElementById("ep-weight").value =
        current.default_weight_kg || 62;
      document.getElementById("ep-height").value =
        current.default_height_cm || 167;
      profileFormCard.classList.toggle("d-none");
    });
  }

  if (profileForm) {
    profileForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const updated = await window.DiaYouthAuth.updateProfile({
          name: document.getElementById("ep-name").value,
          default_age: Number(document.getElementById("ep-age").value),
          default_gender: document.getElementById("ep-gender").value,
          default_weight_kg: Number(document.getElementById("ep-weight").value),
          default_height_cm: Number(document.getElementById("ep-height").value),
        });
        renderProfileHeader(updated, null);
        window.DiaYouthAuth.renderSidebarAuthWidget();
        if (profileAlert) {
          profileAlert.className =
            "alert alert-success py-2 px-3 small mt-3 mb-0";
          profileAlert.textContent =
            "Profil berhasil diperbarui dan tersimpan di MySQL.";
        }
      } catch (err) {
        if (profileAlert) {
          profileAlert.className =
            "alert alert-danger py-2 px-3 small mt-3 mb-0";
          profileAlert.textContent = err.message;
        }
      }
    });
  }

  loadHistory();
});
