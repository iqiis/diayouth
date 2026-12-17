/**
 * DIA-YOUTH Auth Module (Role: Tamu / Guest & Pengguna / User)
 */
window.DiaYouthAuth = (function () {
  const TOKEN_KEY = "dia_youth_token_v1";
  const USER_KEY = "dia_youth_user_v1";
  const GUEST_MIGRATE_FLAG = "dia_youth_guest_has_custom_v1";

  function getToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || "";
    } catch (e) {
      return "";
    }
  }

  function getUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function isLoggedIn() {
    return Boolean(getToken() && getUser());
  }

  function setSession(token, user) {
    try {
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    } catch (e) {}
  }

  function clearSession() {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    } catch (e) {}
  }

  function authHeaders(extra = {}) {
    const token = getToken();
    const headers = { "Content-Type": "application/json", ...extra };
    if (token) headers["Authorization"] = `Bearer ${token}`;
    return headers;
  }

  function markGuestCustomData() {
    try {
      localStorage.setItem(GUEST_MIGRATE_FLAG, "1");
    } catch (e) {}
  }

  function hasGuestCustomData() {
    try {
      return localStorage.getItem(GUEST_MIGRATE_FLAG) === "1";
    } catch (e) {
      return false;
    }
  }

  async function migrateGuestHistoryIfNeeded() {
    if (!isLoggedIn() || !hasGuestCustomData()) return 0;
    const history = window.DiaYouthStore.getGuestHistoryOnly();
    if (!history.length) return 0;

    try {
      const res = await fetch("/api/screenings/migrate", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify(history),
      });
      if (res.ok) {
        const data = await res.json();
        localStorage.removeItem(GUEST_MIGRATE_FLAG);
        return data.migrated || 0;
      }
    } catch (e) {}
    return 0;
  }

  async function login(email, password) {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "Login gagal.");
    setSession(data.access_token, data.user);
    const migrated = await migrateGuestHistoryIfNeeded();
    return { user: data.user, migrated };
  }

  async function register(payload) {
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "Registrasi gagal.");
    setSession(data.access_token, data.user);
    const migrated = await migrateGuestHistoryIfNeeded();
    return { user: data.user, migrated };
  }

  async function updateProfile(payload) {
    const res = await fetch("/api/auth/profile", {
      method: "PUT",
      headers: authHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "Gagal memperbarui profil.");
    localStorage.setItem(USER_KEY, JSON.stringify(data.user));
    return data.user;
  }

  function logout() {
    clearSession();
    window.location.href = "index.html";
  }

  function getInitials(name) {
    if (!name) return "U";
    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join("");
  }

  function renderSidebarAuthWidget() {
    const slot = document.getElementById("sidebar-auth-slot");
    if (!slot) return;

    const user = getUser();
    if (isLoggedIn() && user) {
      slot.innerHTML = `
        <div class="dy-card-sub p-2 d-flex flex-column gap-2">
          <div class="d-flex align-items-center gap-2">
            <div class="avatar-circle" style="width: 34px; height: 34px; font-size: 0.78rem;">${getInitials(user.name)}</div>
            <div class="min-w-0">
              <div class="fw-semibold small text-truncate">${user.name}</div>
              <div class="text-dy-muted text-truncate" style="font-size: 0.7rem;">Pengguna · ${user.email}</div>
            </div>
          </div>
          <button id="btn-sidebar-logout" type="button" class="btn btn-sm btn-dy-secondary w-100 py-1" style="font-size: 0.75rem;">
            <span class="material-symbols-outlined" style="font-size: 15px;" aria-hidden="true">logout</span>
            <span>Keluar</span>
          </button>
        </div>
      `;
      const btn = document.getElementById("btn-sidebar-logout");
      if (btn) btn.addEventListener("click", logout);
    } else {
      slot.innerHTML = `
        <div class="dy-card-sub p-2 d-flex flex-column gap-2">
          <div class="d-flex align-items-center justify-content-between">
            <span class="dy-badge-mod" style="font-size: 0.68rem; padding: 0.2rem 0.55rem;">Mode Tamu</span>
            <span class="text-dy-muted" style="font-size: 0.68rem;">Tanpa Login</span>
          </div>
          <a href="login.html" class="btn btn-sm btn-dy-primary w-100 py-1 text-decoration-none" style="font-size: 0.75rem;">
            <span class="material-symbols-outlined" style="font-size: 15px;" aria-hidden="true">login</span>
            <span>Masuk / Daftar</span>
          </a>
        </div>
      `;
    }

    // Tampilkan ikon gembok di sidebar pada semua halaman saat Mode Tamu
    const historyLink = document.querySelector(
      '.sidebar-nav a[href="profil-riwayat.html"]',
    );
    if (historyLink) {
      let lockIcon = document.getElementById("sidebar-lock-icon");
      if (!lockIcon) {
        lockIcon = document.createElement("span");
        lockIcon.id = "sidebar-lock-icon";
        lockIcon.className = "material-symbols-outlined ms-auto d-none";
        lockIcon.style.fontSize = "16px";
        lockIcon.style.opacity = "0.7";
        lockIcon.title = "Butuh login";
        lockIcon.setAttribute("aria-hidden", "true");
        lockIcon.textContent = "lock";
        historyLink.appendChild(lockIcon);
      }
      lockIcon.classList.toggle("d-none", isLoggedIn());
    }
  }

  return {
    getToken,
    getUser,
    isLoggedIn,
    authHeaders,
    markGuestCustomData,
    login,
    register,
    updateProfile,
    logout,
    getInitials,
    renderSidebarAuthWidget,
  };
})();