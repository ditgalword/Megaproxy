
document.addEventListener("DOMContentLoaded", () => {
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

  function openAuth(mode) {
    if (!authModal || !authForm) return;

    authMode = mode;
    authModal.hidden = false;
    authForm.reset();

    if (authStatus) authStatus.textContent = "";

    if (mode === "login") {
      if (authTitle) authTitle.textContent = "MEGAPROXY Login";
      if (authMessage) authMessage.textContent = "Login to your account.";
      if (authSubmit) authSubmit.textContent = "Login";

      if (authSwitch) {
        authSwitch.innerHTML =
          'Don\'t have an account? <button id="switchToRegister" type="button">Create account</button>';
      }
    } else {
      if (authTitle) authTitle.textContent = "Create MEGAPROXY Account";
      if (authMessage) authMessage.textContent = "Register with your email and password.";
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

  function showDashboard(user) {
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
  }

  function showPublicSite() {
    if (dashboard) dashboard.hidden = true;
    if (publicSite) publicSite.hidden = false;
    closeAuth();

    if (loginBtn) loginBtn.hidden = false;
    if (registerBtn) registerBtn.hidden = false;
    if (logoutBtn) logoutBtn.hidden = true;

    window.scrollTo(0, 0);
  }

  if (loginBtn) {
    loginBtn.addEventListener("click", () => openAuth("login"));
  }

  if (registerBtn) {
    registerBtn.addEventListener("click", () => openAuth("signup"));
  }

  if (closeModal) {
    closeModal.addEventListener("click", closeAuth);
  }

  if (authModal) {
    authModal.addEventListener("click", (event) => {
      if (event.target === authModal) closeAuth();
    });
  }

  if (authSwitch) {
    authSwitch.addEventListener("click", (event) => {
      if (event.target.id === "switchToRegister") {
        openAuth("signup");
      }

      if (event.target.id === "switchToLogin") {
        openAuth("login");
      }
    });
  }

  if (authForm) {
    authForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      if (!supabaseClient) {
        if (authStatus) {
          authStatus.textContent = "Supabase connection not found. Check index.html.";
        }
        return;
      }

      const email = emailInput?.value.trim();
      const password = passwordInput?.value;

      if (!email || !password) {
        if (authStatus) authStatus.textContent = "Enter email and password.";
        return;
      }

      if (password.length < 6) {
        if (authStatus) {
          authStatus.textContent = "Password must be at least 6 characters.";
        }
        return;
      }

      if (authSubmit) authSubmit.disabled = true;
      if (authStatus) authStatus.textContent = "Please wait...";

      try {
        if (authMode === "signup") {
          const { data, error } = await supabaseClient.auth.signUp({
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
                "Registration successful. Check your email and confirm your account, then login.";
            }
          }
        } else {
          const { data, error } = await supabaseClient.auth.signInWithPassword({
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
          authStatus.textContent = error.message || "Something went wrong.";
        }
      } finally {
        if (authSubmit) authSubmit.disabled = false;
      }
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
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
  }

  async function checkLogin() {
    if (!supabaseClient) {
      console.error("Supabase client not found.");
      showPublicSite();
      return;
    }

    try {
      const { data, error } = await supabaseClient.auth.getSession();

      if (error) throw error;

      if (data.session) {
        showDashboard(data.session.user);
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
      } else {
        showPublicSite();
      }
    });
  }

  document.querySelectorAll("[data-plan]").forEach((button) => {
    button.addEventListener("click", () => {
      showToast(
        button.dataset.plan +
        " selected. Payment and proxy allocation are not connected yet."
      );
    });
  });

  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", (event) => {
      const target = document.querySelector(link.getAttribute("href"));

      if (target) {
        event.preventDefault();
        target.scrollIntoView({ behavior: "smooth" });
      }
    });
  });

  checkLogin();
});
