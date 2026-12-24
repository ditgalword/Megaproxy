
const supabaseClient = window.supabaseClient;

const publicSite = document.getElementById("publicSite");
const dashboard = document.getElementById("dashboard");
const authModal = document.getElementById("authModal");
const authForm = document.getElementById("authForm");
const authTitle = document.getElementById("authTitle");
const authMessage = document.getElementById("authMessage");
const authSubmit = document.getElementById("authSubmit");
const authStatus = document.getElementById("authStatus");
const authSwitch = document.getElementById("authSwitch");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");

const loginBtn = document.getElementById("loginBtn");
const registerBtn = document.getElementById("registerBtn");
const logoutBtn = document.getElementById("logoutBtn");
const closeModal = document.getElementById("closeModal");
const switchToRegister = document.getElementById("switchToRegister");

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
  authMode = mode;
  authModal.hidden = false;
  authStatus.textContent = "";
  authForm.reset();

  if (mode === "login") {
    authTitle.textContent = "MEGAPROXY Login";
    authMessage.textContent = "Login to your account.";
    authSubmit.textContent = "Login";
    authSwitch.innerHTML =
      'Don\'t have an account? <button id="switchToRegister" type="button">Create account</button>';
  } else {
    authTitle.textContent = "Create MEGAPROXY Account";
    authMessage.textContent = "Register with your email and password.";
    authSubmit.textContent = "Create Account";
    authSwitch.innerHTML =
      'Already have an account? <button id="switchToLogin" type="button">Login</button>';
  }
}

function closeAuth() {
  authModal.hidden = true;
  authStatus.textContent = "";
}

function showDashboard(user) {
  publicSite.hidden = true;
  dashboard.hidden = false;
  authModal.hidden = true;

  loginBtn.hidden = true;
  registerBtn.hidden = true;
  logoutBtn.hidden = false;

  document.getElementById("userEmail").textContent =
    user?.email || "Your account";

  window.scrollTo(0, 0);
}

function showPublicSite() {
  dashboard.hidden = true;
  publicSite.hidden = false;

  loginBtn.hidden = false;
  registerBtn.hidden = false;
  logoutBtn.hidden = true;

  window.scrollTo(0, 0);
}

loginBtn.addEventListener("click", () => openAuth("login"));
registerBtn.addEventListener("click", () => openAuth("signup"));
closeModal.addEventListener("click", closeAuth);

authModal.addEventListener("click", (event) => {
  if (event.target === authModal) {
    closeAuth();
  }
});

authSwitch.addEventListener("click", (event) => {
  if (event.target.id === "switchToRegister") {
    openAuth("signup");
  }

  if (event.target.id === "switchToLogin") {
    openAuth("login");
  }
});

authForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  authSubmit.disabled = true;
  authStatus.textContent = "Please wait...";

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
        authStatus.textContent =
          "Registration successful. Please check your email and confirm your account, then login.";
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
    authStatus.textContent = error.message || "Something went wrong.";
  } finally {
    authSubmit.disabled = false;
  }
});

logoutBtn.addEventListener("click", async () => {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    showToast(error.message);
    return;
  }

  showPublicSite();
  showToast("You have logged out.");
});

// Check existing login session when the page opens
async function checkLogin() {
  const { data, error } = await supabaseClient.auth.getSession();

  if (error) {
    showPublicSite();
    return;
  }

  if (data.session) {
    showDashboard(data.session.user);
  } else {
    showPublicSite();
  }
}

checkLogin();

// Keep the page updated when the login session changes
supabaseClient.auth.onAuthStateChange((event, session) => {
  if (session) {
    showDashboard(session.user);
  } else {
    showPublicSite();
  }
});

// Demo plan buttons: no payment or proxy allocation is performed yet
document.querySelectorAll("[data-plan]").forEach((button) => {
  button.addEventListener("click", () => {
    const plan = button.dataset.plan;
    showToast(
      plan + " selected. Online ordering and payment are not connected yet."
    );
  });
});
