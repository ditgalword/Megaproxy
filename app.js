
document.addEventListener("DOMContentLoaded", () => {
  // =====================================
  // MEGAPROXY - MAIN APPLICATION
  // =====================================

  const supabaseClient = window.supabaseClient;

  const publicSite = document.getElementById("publicSite");
  const dashboard = document.getElementById("dashboard");
  const authModal = document.getElementById("authModal");
  const authForm = document.getElementById("authForm");

  const authTitle = document.getElementById("authTitle");
  const authMessage = document.getElementById("authMessage");
  const authStatus = document.getElementById("authStatus");
  const authSwitch = document.getElementById("authSwitch");

  const emailInput = document.getElementById("email");
  const passwordInput = document.getElementById("password");

  const loginBtn = document.getElementById("loginBtn");
  const registerBtn = document.getElementById("registerBtn");
  const logoutBtn = document.getElementById("logoutBtn");
  const closeModal = document.getElementById("closeModal");

  const authSubmit = authForm?.querySelector(
    'button[type="submit"]'
  );

  let authMode = "login";
  let currentUser = null;

  // =====================================
  // TOAST MESSAGE
  // =====================================

  function showToast(message) {
    const toast = document.getElementById("toast");

    if (!toast) {
      alert(message);
      return;
    }

    toast.textContent = message;
    toast.classList.add("show");

    setTimeout(() => {
      toast.classList.remove("show");
    }, 3500);
  }

  // =====================================
  // AUTH MODAL
  // =====================================

  function openAuth(mode) {
    if (!authModal || !authForm) return;

    authMode = mode;
    authModal.hidden = false;
    authForm.reset();

    if (authStatus) authStatus.textContent = "";

    if (mode === "login") {
      if (authTitle) authTitle.textContent = "MEGAPROXY Login";
      if (authMessage) {
        authMessage.textContent = "Login to your account.";
      }
      if (authSubmit) authSubmit.textContent = "Login";

      if (authSwitch) {
        authSwitch.innerHTML =
          'Don\'t have an account? <button id="switchToRegister" type="button">Create account</button>';
      }
    } else {
      if (authTitle) {
        authTitle.textContent = "Create MEGAPROXY Account";
      }
      if (authMessage) {
        authMessage.textContent =
          "Register with your email and password.";
      }
      if (authSubmit) authSubmit.textContent = "Create Account";

      if (authSwitch) {
        authSwitch.innerHTML =
          'Already have an account? <button id="switchToLogin" type="button">Login</button>';
      }
    }
  }

  function closeAuth() {
    if (authModal) authModal.hidden = true;
    if (authStatus) authStatus.textContent = "";
  }

  // =====================================
  // DASHBOARD
  // =====================================

  function showDashboard(user) {
    currentUser = user;

    if (publicSite) publicSite.hidden = true;
    if (dashboard) dashboard.hidden = false;

    closeAuth();

    if (loginBtn) loginBtn.hidden = true;
    if (registerBtn) registerBtn.hidden = true;
    if (logoutBtn) logoutBtn.hidden = false;

    const userEmail = document.getElementById("userEmail");

    if (userEmail) {
      userEmail.textContent = user?.email || "Your account";
    }

    window.scrollTo(0, 0);

    loadOrders();
  }

  function showPublicSite() {
    currentUser = null;

    if (dashboard) dashboard.hidden = true;
    if (publicSite) publicSite.hidden = false;

    closeAuth();

    if (loginBtn) loginBtn.hidden = false;
    if (registerBtn) registerBtn.hidden = false;
    if (logoutBtn) logoutBtn.hidden = true;

    window.scrollTo(0, 0);
  }

  // =====================================
  // AUTH BUTTONS
  // =====================================

  loginBtn?.addEventListener("click", () => {
    openAuth("login");
  });

  registerBtn?.addEventListener("click", () => {
    openAuth("signup");
  });

  closeModal?.addEventListener("click", closeAuth);

  authModal?.addEventListener("click", (event) => {
    if (event.target === authModal) {
      closeAuth();
    }
  });

  authSwitch?.addEventListener("click", (event) => {
    if (event.target.id === "switchToRegister") {
      openAuth("signup");
    }

    if (event.target.id === "switchToLogin") {
      openAuth("login");
    }
  });

  // =====================================
  // LOGIN / SIGNUP
  // =====================================

  authForm?.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!supabaseClient) {
      if (authStatus) {
        authStatus.textContent =
          "Supabase connection not found. Check index.html.";
      }
      return;
    }

    const email = emailInput?.value.trim();
    const password = passwordInput?.value;

    if (!email || !password) {
      if (authStatus) {
        authStatus.textContent = "Enter email and password.";
      }
      return;
    }

    if (password.length < 6) {
      if (authStatus) {
        authStatus.textContent =
          "Password must be at least 6 characters.";
      }
      return;
    }

    if (authSubmit) authSubmit.disabled = true;
    if (authStatus) authStatus.textContent = "Please wait...";

    try {
      if (authMode === "signup") {
        const { data, error } =
          await supabaseClient.auth.signUp({
            email,
            password
          });

        if (error) throw error;

        if (data.session) {
          showDashboard(data.user);
          showToast("Account created successfully!");
        } else {
          if (authStatus) {
            authStatus.textContent =
              "Account created. Please login. If email confirmation is enabled, confirm your email first.";
          }
        }
      } else {
        const { data, error } =
          await supabaseClient.auth.signInWithPassword({
            email,
            password
          });

        if (error) throw error;

        showDashboard(data.user);
        showToast("Login successful!");
      }
    } catch (error) {
      console.error("Authentication error:", error);

      if (authStatus) {
        authStatus.textContent =
          error.message || "Authentication failed.";
      }
    } finally {
      if (authSubmit) authSubmit.disabled = false;
    }
  });

  // =====================================
  // LOGOUT
  // =====================================

  logoutBtn?.addEventListener("click", async () => {
    if (!supabaseClient) {
      showToast("Supabase connection not found.");
      return;
    }

    const { error } = await supabaseClient.auth.signOut();

    if (error) {
      showToast(error.message);
      return;
    }

    showPublicSite();
    showToast("Logged out successfully.");
  });

  // =====================================
  // BUY PROXY - CREATE ORDER
  // =====================================

  function getPlanId(planName) {
    const name = String(planName || "").toLowerCase();

    if (name.includes("basic")) return "basic";
    if (name.includes("standard")) return "standard";
    if (name.includes("premium")) return "premium";

    return null;
  }

  document.querySelectorAll("[data-plan]").forEach((button) => {
    const originalText = button.textContent.trim();

    button.addEventListener("click", async () => {
      if (!supabaseClient) {
        showToast("Database connection not found.");
        return;
      }

      const planId = getPlanId(button.dataset.plan);

      if (!planId) {
        showToast("Invalid proxy plan.");
        return;
      }

      try {
        const { data: sessionData, error: sessionError } =
          await supabaseClient.auth.getSession();

        if (sessionError) throw sessionError;

        if (!sessionData.session) {
          showToast("Please login before ordering.");
          openAuth("login");
          return;
        }

        button.disabled = true;
        button.textContent = "Please wait...";

        const { data, error } = await supabaseClient.rpc(
          "create_proxy_order",
          { p_plan: planId }
        );

        if (error) throw error;

        showToast("Order created successfully! Order ID: " + data);

        await loadOrders();

      } catch (error) {
        console.error("Order creation error:", error);
        showToast(error.message || "Order creation failed.");
      } finally {
        button.disabled = false;
        button.textContent = originalText;
      }
    });
  });

  // =====================================
  // MY ORDERS
  // =====================================

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => {
      const entities = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
      };

      return entities[char];
    });
  }

  function getOrdersContainer() {
    const section = document.getElementById("orders");

    if (!section) return null;

    let container = document.getElementById("ordersList");

    if (!container) {
      container = document.createElement("div");
      container.id = "ordersList";
      section.appendChild(container);
    }

    return container;
  }

  async function loadOrders() {
    if (!supabaseClient || !currentUser) return;

    const container = getOrdersContainer();

    if (!container) return;

    container.innerHTML = "<p>Loading your orders...</p>";

    try {
      const { data, error } = await supabaseClient
        .from("proxy_orders")
        .select(
          "id, plan_id, amount, status, payment_status, created_at"
        )
        .order("created_at", { ascending: false });

      if (error) throw error;

      if (!data || data.length === 0) {
        container.innerHTML =
          "<p>No orders yet. Select a proxy plan to create your first order.</p>";
        return;
      }

      container.innerHTML = data.map((order) => {
        const date = new Date(order.created_at).toLocaleString();

        return `
          <article class="card order-item">
            <h3>${escapeHTML(order.plan_id.toUpperCase())} Proxy</h3>
            <p>Order ID: ${escapeHTML(order.id)}</p>
            <p>Amount: ₹${escapeHTML(order.amount)}</p>
            <p>Order Status: ${escapeHTML(order.status)}</p>
            <p>Payment Status: ${escapeHTML(order.payment_status)}</p>
            <p>Created: ${escapeHTML(date)}</p>
          </article>
        `;
      }).join("");

    } catch (error) {
      console.error("Orders loading error:", error);

      container.innerHTML =
        "<p>Unable to load orders. Please refresh and try again.</p>";
    }
  }

  // =====================================
  // MY PROXIES
  // =====================================

  function showProxyMessage() {
    const section = document.getElementById("myProxies");

    if (!section || !currentUser) return;

    const message = section.querySelector(".proxy-info");

    if (message) {
      message.textContent =
        "Your proxy will appear here after payment verification and actual proxy allocation.";
    }
  }

  // =====================================
  // AUTH SESSION CHECK
  // =====================================

  async function checkLogin() {
    if (!supabaseClient) {
      console.error("Supabase client not found.");
      showPublicSite();
      return;
    }

    try {
      const { data, error } =
        await supabaseClient.auth.getSession();

      if (error) throw error;

      if (data.session) {
        showDashboard(data.session.user);
        showProxyMessage();
      } else {
        showPublicSite();
      }
    } catch (error) {
      console.error("Session error:", error);
      showPublicSite();
    }
  }

  if (supabaseClient) {
    supabaseClient.auth.onAuthStateChange((event, session) => {
      if (session) {
        showDashboard(session.user);
        showProxyMessage();
      } else {
        showPublicSite();
      }
    });
  }

  // =====================================
  // NAVIGATION
  // =====================================

  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", (event) => {
      const selector = link.getAttribute("href");

      if (!selector || selector === "#") return;

      const target = document.querySelector(selector);

      if (target) {
        event.preventDefault();

        target.scrollIntoView({
          behavior: "smooth"
        });
      }
    });
  });

  // =====================================
  // START APPLICATION
  // =====================================

  checkLogin();
});
