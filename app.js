
/* MEGAPROXY - Main JavaScript */

document.addEventListener("DOMContentLoaded", function () {

  // Product data
  const products = [
    {
      name: "Basic Proxy",
      description: "Reliable proxy connection",
      price: 30,
      stock: 15
    },
    {
      name: "Standard Proxy",
      description: "High speed connection",
      price: 50,
      stock: 20
    },
    {
      name: "Premium Proxy",
      description: "Premium speed and stability",
      price: 80,
      stock: 10
    }
  ];

  // Toast notification
  function toast(message) {
    let box = document.getElementById("toast");

    if (!box) {
      box = document.createElement("div");
      box.id = "toast";
      document.body.appendChild(box);
    }

    box.textContent = message;
    box.style.cssText =
      "position:fixed;bottom:25px;right:25px;background:#08b9f7;color:#001326;padding:14px 22px;border-radius:9px;z-index:99999;font-weight:bold;";

    setTimeout(() => {
      box.style.display = "none";
    }, 3000);

    box.style.display = "block";
  }

  // Create modal
  function showModal(title, content) {
    let modal = document.getElementById("megaproxyModal");

    if (!modal) {
      modal = document.createElement("div");
      modal.id = "megaproxyModal";

      modal.style.cssText =
        "position:fixed;inset:0;background:#000b;display:flex;align-items:center;justify-content:center;z-index:99998;padding:20px;";

      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div style="background:#0b1b3d;color:white;padding:25px;border:1px solid #087eea;border-radius:15px;width:100%;max-width:420px;position:relative;">
        <button id="modalClose" style="position:absolute;right:15px;top:12px;background:none;border:0;color:white;font-size:25px;cursor:pointer;">×</button>
        <h2 style="margin-top:0;">${title}</h2>
        ${content}
      </div>
    `;

    modal.style.display = "flex";

    document.getElementById("modalClose").onclick = function () {
      modal.style.display = "none";
    };

    modal.onclick = function (event) {
      if (event.target === modal) {
        modal.style.display = "none";
      }
    };
  }

  // Login
  function login() {
    showModal("Welcome Back", `
      <form id="loginForm">
        <label>Email Address</label>
        <input type="email" required placeholder="Enter email"
          style="width:100%;padding:12px;margin:8px 0 15px;box-sizing:border-box;">

        <label>Password</label>
        <input type="password" required placeholder="Enter password"
          style="width:100%;padding:12px;margin:8px 0 15px;box-sizing:border-box;">

        <button type="submit" style="width:100%;padding:13px;background:#08b9f7;color:#001326;border:0;border-radius:8px;font-weight:bold;">
          Login
        </button>

        <p style="font-size:12px;color:#aabbd5;">
          Demo only. Secure login backend is not connected.
        </p>
      </form>
    `);

    document.getElementById("loginForm").onsubmit = function (e) {
      e.preventDefault();
      toast("Login backend is not connected yet.");
    };
  }

  // Registration
  function register() {
    showModal("Create Account", `
      <form id="registerForm">
        <label>Full Name</label>
        <input required placeholder="Enter your name"
          style="width:100%;padding:12px;margin:8px 0 15px;box-sizing:border-box;">

        <label>Email Address</label>
        <input type="email" required placeholder="Enter email"
          style="width:100%;padding:12px;margin:8px 0 15px;box-sizing:border-box;">

        <label>Password</label>
        <input type="password" required placeholder="Create password"
          style="width:100%;padding:12px;margin:8px 0 15px;box-sizing:border-box;">

        <button type="submit" style="width:100%;padding:13px;background:#08b9f7;color:#001326;border:0;border-radius:8px;font-weight:bold;">
          Create Account
        </button>

        <p style="font-size:12px;color:#aabbd5;">
          Demo only. Account registration backend is not connected.
        </p>
      </form>
    `);

    document.getElementById("registerForm").onsubmit = function (e) {
      e.preventDefault();
      toast("Registration backend is not connected yet.");
    };
  }

  // Login and signup buttons
  const loginBtn = document.getElementById("loginBtn");
  const registerBtn = document.getElementById("registerBtn");

  if (loginBtn) {
    loginBtn.addEventListener("click", login);
  }

  if (registerBtn) {
    registerBtn.addEventListener("click", register);
  }

  // Close existing modal if present
  const closeModal = document.getElementById("closeModal");

  if (closeModal) {
    closeModal.addEventListener("click", function () {
      const modal = document.getElementById("authModal");
      if (modal) modal.style.display = "none";
    });
  }

  // Product search
  const search = document.getElementById("search");

  if (search) {
    search.addEventListener("input", function () {
      const query = search.value.toLowerCase();

      document.querySelectorAll(".product-card").forEach(card => {
        card.style.display =
          card.textContent.toLowerCase().includes(query) ? "" : "none";
      });
    });
  }

  // Product rental buttons
  document.addEventListener("click", function (event) {

    const rentButton = event.target.closest(
      ".rent-btn, .plan-btn, [data-rent]"
    );

    if (rentButton) {
      const card = rentButton.closest(
        ".product-card, .product, .plan-card"
      );

      const productName = card
        ? card.querySelector("h3, h4, h2")?.textContent || "Proxy Plan"
        : "Proxy Plan";

      const priceText = card
        ? card.querySelector(".price")?.textContent || "₹30"
        : "₹30";

      showModal("Rental Request", `
        <p>Selected Plan: <b>${productName}</b></p>
        <p>Price: <b>${priceText}</b></p>

        <label>Quantity</label>
        <input id="rentQuantity" type="number" min="1" value="1"
          style="width:100%;padding:12px;margin:8px 0 15px;box-sizing:border-box;">

        <label>Email Address</label>
        <input id="rentEmail" type="email" placeholder="Enter email"
          style="width:100%;padding:12px;margin:8px 0 15px;box-sizing:border-box;">

        <button id="rentContinue" style="width:100%;padding:13px;background:#08b9f7;color:#001326;border:0;border-radius:8px;font-weight:bold;">
          Continue
        </button>

        <p style="font-size:12px;color:#aabbd5;">
          Demo only. Payment and proxy allocation are not connected.
        </p>
      `);

      document.getElementById("rentContinue").onclick = function () {
        const email = document.getElementById("rentEmail").value;

        if (!email) {
          toast("Please enter your email address.");
          return;
        }

        toast("Rental backend is not connected yet.");
      };
    }

    // Dashboard navigation
    const panelButton = event.target.closest("[data-panel]");

    if (panelButton) {
      const panel = panelButton.dataset.panel;

      const messages = {
        orders: "Your rental orders will appear here.",
        wallet: "Your wallet balance will appear here.",
        support: "Contact support for assistance."
      };

      showModal(
        panel.charAt(0).toUpperCase() + panel.slice(1),
        `<p>${messages[panel] || "Section coming soon."}</p>`
      );
    }

  });

  // Admin preview
  const adminBtn = document.getElementById("adminBtn");

  if (adminBtn) {
    adminBtn.addEventListener("click", function () {
      showModal(
        "Admin Panel",
        "<p>Admin panel preview. Secure admin authentication and database are not connected.</p>"
      );
    });
  }

  // Mobile menu
  const menuBtn = document.getElementById("menuBtn");
  const nav = document.getElementById("nav");

  if (menuBtn && nav) {
    menuBtn.addEventListener("click", function () {
      nav.classList.toggle("active");
    });
  }

  // Current year
  const year = document.getElementById("year");

  if (year) {
    year.textContent = new Date().getFullYear();
  }

  console.log("MEGAPROXY JavaScript loaded successfully.");

});
