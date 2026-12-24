
document.addEventListener("DOMContentLoaded", () => {
  const db = window.supabaseClient;

  const $ = (id) => document.getElementById(id);
  let authMode = "login";
  let currentUser = null;
  let selectedOrder = null;
  let paymentSettings = null;
  let toastTimer = null;

  const escapeHTML = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;",
      '"': "&quot;", "'": "&#039;"
    })[c]);

  function toast(message) {
    const el = $("toast");
    if (!el) return alert(message);
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 4000);
  }

  function setMessage(id, message) {
    const el = $(id);
    if (el) el.textContent = message;
  }

  function openAuth(mode) {
    authMode = mode;
    $("authModal").hidden = false;
    $("authForm").reset();
    setMessage("authStatus", "");

    $("authTitle").textContent =
      mode === "login" ? "MEGAPROXY Login" : "Create MEGAPROXY Account";
    $("authMessage").textContent =
      mode === "login" ? "Login to your account." : "Register with your email and password.";
    $("authSubmit").textContent =
      mode === "login" ? "Login" : "Create Account";

    $("authSwitch").innerHTML = mode === "login"
      ? 'Don\'t have an account? <button id="switchToRegister" type="button">Create account</button>'
      : 'Already have an account? <button id="switchToLogin" type="button">Login</button>';
  }

  function closeAuth() {
    $("authModal").hidden = true;
  }

  function showPublic() {
    currentUser = null;
    $("publicSite").hidden = false;
    $("dashboard").hidden = true;
    $("loginBtn").hidden = false;
    $("registerBtn").hidden = false;
    $("logoutBtn").hidden = true;
    $("adminNav").hidden = true;
    $("adminPanel").hidden = true;
    closeAuth();
  }

  async function showDashboard(user) {
    currentUser = user;
    $("publicSite").hidden = true;
    $("dashboard").hidden = false;
    $("loginBtn").hidden = true;
    $("registerBtn").hidden = true;
    $("logoutBtn").hidden = false;
    $("userEmail").textContent = user.email || "Your account";
    closeAuth();

    await Promise.all([
      loadOrders(),
      loadPaymentSettings(),
      loadMyPayments(),
      loadWallet()
    ]);

    await checkAdmin();
  }

  $("loginBtn").addEventListener("click", () => openAuth("login"));
  $("registerBtn").addEventListener("click", () => openAuth("signup"));
  $("closeModal").addEventListener("click", closeAuth);

  $("authModal").addEventListener("click", (event) => {
    if (event.target === $("authModal")) closeAuth();
  });

  $("authSwitch").addEventListener("click", (event) => {
    if (event.target.id === "switchToRegister") openAuth("signup");
    if (event.target.id === "switchToLogin") openAuth("login");
  });

  $("authForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = $("email").value.trim();
    const password = $("password").value;

    if (!db) return setMessage("authStatus", "Database connection unavailable.");
    if (password.length < 6) return setMessage("authStatus", "Password must be at least 6 characters.");

    $("authSubmit").disabled = true;
    setMessage("authStatus", "Please wait...");

    try {
      if (authMode === "signup") {
        const { data, error } = await db.auth.signUp({ email, password });
        if (error) throw error;

        if (data.session) {
          await showDashboard(data.user);
          toast("Account created successfully.");
        } else {
          setMessage("authStatus", "Account created. Please login. Email confirmation may be required by your Supabase settings.");
        }
      } else {
        const { data, error } = await db.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await showDashboard(data.user);
        toast("Login successful.");
      }
    } catch (error) {
      setMessage("authStatus", error.message || "Authentication failed.");
    } finally {
      $("authSubmit").disabled = false;
    }
  });

  $("logoutBtn").addEventListener("click", async () => {
    const { error } = await db.auth.signOut();
    if (error) return toast(error.message);
    showPublic();
    toast("Logged out.");
  });

  async function loadOrders() {
    if (!currentUser) return;

    const list = $("ordersList");
    list.textContent = "Loading orders...";

    const { data, error } = await db
      .from("proxy_orders")
      .select("id,plan_id,amount,status,payment_status,created_at")
      .order("created_at", { ascending: false });

    if (error) {
      list.textContent = error.message;
      return;
    }

    $("totalOrderCount").textContent = data.length;

    if (!data.length) {
      list.textContent = "No orders yet.";
      return;
    }

    list.innerHTML = data.map((order) => `
      <article class="card order-item">
        <h3>${escapeHTML(order.plan_id.toUpperCase())} Proxy</h3>
        <p>Order: ${escapeHTML(order.id)}</p>
        <p>Amount: ₹${escapeHTML(order.amount)}</p>
        <p>Order status: ${escapeHTML(order.status)}</p>
        <p>Payment: ${escapeHTML(order.payment_status)}</p>
        <p>${escapeHTML(new Date(order.created_at).toLocaleString())}</p>
        ${order.payment_status !== "paid" ? `
          <button class="btn-primary pay-order" data-order="${escapeHTML(order.id)}">Pay Now</button>
        ` : `<span>Payment confirmed</span>`}
      </article>
    `).join("");

    list.querySelectorAll(".pay-order").forEach((button) => {
      button.addEventListener("click", () => {
        const order = data.find((item) => item.id === button.dataset.order);
        if (order) openPayment(order);
      });
    });
  }

  document.querySelectorAll("[data-plan]").forEach((button) => {
    button.addEventListener("click", async () => {
      if (!currentUser) {
        openAuth("login");
        toast("Please login before ordering.");
        return;
      }

      const plan = button.dataset.plan.toLowerCase();
      const planId = plan.includes("basic") ? "basic"
        : plan.includes("standard") ? "standard"
        : plan.includes("premium") ? "premium" : null;

      if (!planId) return toast("Unknown plan.");

      button.disabled = true;
      try {
        const { data, error } = await db.rpc("create_proxy_order", {
          p_plan: planId
        });
        if (error) throw error;

        await loadOrders();

        const { data: order, error: orderError } = await db
          .from("proxy_orders")
          .select("id,plan_id,amount,status,payment_status,created_at")
          .eq("id", data)
          .single();

        if (orderError) throw orderError;

        openPayment(order);
        toast("Order created. Complete your UPI payment.");
      } catch (error) {
        toast(error.message || "Could not create order.");
      } finally {
        button.disabled = false;
      }
    });
  });

  async function loadPaymentSettings() {
    const { data, error } = await db
      .from("payment_settings")
      .select("upi_id,payee_name,instructions,qr_code_url,is_active")
      .eq("id", 1)
      .single();

    if (error) {
      console.error("Payment settings:", error);
      paymentSettings = null;
      return;
    }
    paymentSettings = data;
  }

  function openPayment(order) {
    selectedOrder = order;
    const area = $("paymentArea");
    area.hidden = false;

    $("paymentAmount").textContent = "₹" + Number(order.amount).toFixed(2);
    $("paymentOrderId").textContent = order.id;
    $("paymentForm").reset();
    setMessage("paymentMessage", "");

    if (!paymentSettings || !paymentSettings.is_active ||
        !paymentSettings.upi_id ||
        paymentSettings.upi_id.startsWith("CHANGE-ME")) {
      $("paymentUpiId").textContent = "UPI not configured yet";
      $("paymentQr").style.display = "none";
      $("upiPayLink").hidden = true;
      $("copyUpiBtn").disabled = true;
      setMessage("paymentInstructions", "Payment details are not configured yet. Please contact support.");
      area.scrollIntoView({ behavior: "smooth" });
      return;
    }

    $("copyUpiBtn").disabled = false;
    $("paymentUpiId").textContent = paymentSettings.upi_id;
    $("paymentInstructions").textContent =
      paymentSettings.instructions || "Pay using any UPI app.";

    const params = new URLSearchParams({
      pa: paymentSettings.upi_id,
      pn: paymentSettings.payee_name || "MEGAPROXY",
      am: Number(order.amount).toFixed(2),
      cu: "INR",
      tn: "MEGAPROXY Order " + order.id
    });
    const upiLink = "upi://pay?" + params.toString();

    $("upiPayLink").href = upiLink;
    $("upiPayLink").hidden = false;

    const qr = $("paymentQr");
    qr.src = paymentSettings.qr_code_url ||
      "https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=" +
      encodeURIComponent(upiLink);
    qr.style.display = "block";
    qr.onerror = () => {
      qr.style.display = "none";
      setMessage("paymentMessage", "QR image could not load. Use the UPI ID or UPI app link.");
    };

    area.scrollIntoView({ behavior: "smooth" });
  }

  $("copyUpiBtn").addEventListener("click", async () => {
    if (!paymentSettings?.upi_id) return;
    try {
      await navigator.clipboard.writeText(paymentSettings.upi_id);
      toast("UPI ID copied.");
    } catch {
      toast("Please copy the UPI ID manually.");
    }
  });

  $("paymentForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!currentUser || !selectedOrder) {
      return setMessage("paymentMessage", "Select an order first.");
    }

    const utr = $("paymentUtr").value.trim();
    const file = $("paymentScreenshot").files[0];

    if (utr.length < 6) {
      return setMessage("paymentMessage", "Enter a valid UTR / transaction reference.");
    }

    const submit = $("paymentSubmitBtn");
    submit.disabled = true;
    setMessage("paymentMessage", "Submitting payment details...");

    try {
      let screenshotPath = null;

      if (file) {
        const allowed = ["image/jpeg", "image/png", "image/webp"];
        if (!allowed.includes(file.type)) {
          throw new Error("Upload JPG, PNG or WEBP image only.");
        }
        if (file.size > 5 * 1024 * 1024) {
          throw new Error("Screenshot must be 5 MB or smaller.");
        }

        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        screenshotPath = `${currentUser.id}/${selectedOrder.id}/${Date.now()}-${safeName}`;

        const { error: uploadError } = await db.storage
          .from("payment-screenshots")
          .upload(screenshotPath, file, {
            cacheControl: "3600",
            upsert: false,
            contentType: file.type
          });

        if (uploadError) throw uploadError;
      }

      const { data: paymentId, error } = await db.rpc(
        "submit_proxy_payment",
        {
          p_order_id: selectedOrder.id,
          p_utr: utr
        }
      );

      if (error) throw error;

      if (screenshotPath) {
        const { error: updateError } = await db
          .from("payment_submissions")
          .update({ screenshot_url: screenshotPath })
          .eq("id", paymentId);

        // Upload path remains stored in the private bucket.
        // If the update is blocked by RLS, the UTR submission is still recorded.
        if (updateError) {
          console.warn("Screenshot path update was blocked:", updateError.message);
        }
      }

      setMessage("paymentMessage", "Payment details submitted. Admin will verify your payment.");
      $("paymentForm").reset();
      await loadMyPayments();
      await loadOrders();
    } catch (error) {
      setMessage("paymentMessage", error.message || "Payment submission failed.");
    } finally {
      submit.disabled = false;
    }
  });

  async function loadMyPayments() {
    if (!currentUser) return;

    const list = $("myPaymentsList");
    const { data, error } = await db
      .from("payment_submissions")
      .select("id,order_id,amount,utr,status,admin_note,created_at")
      .order("created_at", { ascending: false });

    if (error) {
      list.textContent = error.message;
      return;
    }

    list.innerHTML = data.length ? data.map((p) => `
      <article class="card">
        <p>Payment ID: ${escapeHTML(p.id)}</p>
        <p>Order: ${escapeHTML(p.order_id)}</p>
        <p>Amount: ₹${escapeHTML(p.amount)}</p>
        <p>UTR: ${escapeHTML(p.utr)}</p>
        <p>Status: ${escapeHTML(p.status)}</p>
        <p>Admin Note: ${escapeHTML(p.admin_note || "-")}</p>
      </article>
    `).join("") : "<p>No payment submissions yet.</p>";
  }

  async function loadWallet() {
    const { data, error } = await db
      .from("wallets")
      .select("balance")
      .eq("user_id", currentUser.id)
      .maybeSingle();

    if (!error && data) {
      $("walletBalance").textContent = "₹" + Number(data.balance).toFixed(2);
    }
  }

  async function checkAdmin() {
    const { data, error } = await db.rpc("is_megaproxy_admin");
    if (error || data !== true) {
      $("adminNav").hidden = true;
      $("adminPanel").hidden = true;
      return;
    }

    $("adminNav").hidden = false;
    $("adminPanel").hidden = false;
    await loadAdminSettings();
    await loadAdminPayments();
  }

  $("adminNav").addEventListener("click", () => {
    $("adminPanel").scrollIntoView({ behavior: "smooth" });
  });

  async function loadAdminSettings() {
    const { data, error } = await db
      .from("payment_settings")
      .select("*")
      .eq("id", 1)
      .single();

    if (error) return setMessage("adminSettingsMessage", error.message);

    $("adminUpiId").value = data.upi_id || "";
    $("adminPayeeName").value = data.payee_name || "";
    $("adminInstructions").value = data.instructions || "";
    $("adminQrUrl").value = data.qr_code_url || "";
  }

  $("paymentSettingsForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    setMessage("adminSettingsMessage", "Saving settings...");

    const values = {
      upi_id: $("adminUpiId").value.trim(),
      payee_name: $("adminPayeeName").value.trim(),
      instructions: $("adminInstructions").value.trim(),
      qr_code_url: $("adminQrUrl").value.trim() || null,
      updated_at: new Date().toISOString()
    };

    if (!values.upi_id || values.upi_id.startsWith("CHANGE-ME")) {
      return setMessage("adminSettingsMessage", "Enter your real UPI ID.");
    }

    const { error } = await db
      .from("payment_settings")
      .update(values)
      .eq("id", 1);

    if (error) {
      setMessage("adminSettingsMessage", error.message);
      return;
    }

    await loadPaymentSettings();
    setMessage("adminSettingsMessage", "Payment settings saved.");
    toast("UPI settings updated.");
  });

  $("refreshAdminPayments").addEventListener("click", loadAdminPayments);

  async function loadAdminPayments() {
    if (!currentUser) return;

    const list = $("adminPaymentsList");
    list.textContent = "Loading payments...";

    const { data, error } = await db
      .from("payment_submissions")
      .select("id,order_id,user_id,amount,utr,status,admin_note,screenshot_url,created_at")
      .order("created_at", { ascending: false });

    if (error) {
      list.textContent = error.message;
      return;
    }

    if (!data.length) {
      list.textContent = "No payment submissions.";
      return;
    }

    list.innerHTML = data.map((p) => `
      <article class="card">
        <h3>Payment ₹${escapeHTML(p.amount)}</h3>
        <p>Payment ID: ${escapeHTML(p.id)}</p>
        <p>Order ID: ${escapeHTML(p.order_id)}</p>
        <p>Customer ID: ${escapeHTML(p.user_id)}</p>
        <p>UTR: ${escapeHTML(p.utr)}</p>
        <p>Status: ${escapeHTML(p.status)}</p>
        <p>${escapeHTML(new Date(p.created_at).toLocaleString())}</p>
        <div class="admin-screenshot" data-path="${escapeHTML(p.screenshot_url || "")}"></div>
        ${p.status === "pending" ? `
          <input class="admin-note" data-note="${escapeHTML(p.id)}" placeholder="Admin note (optional)">
          <button class="btn-primary approve-payment" data-id="${escapeHTML(p.id)}">Approve</button>
          <button class="btn-outline reject-payment" data-id="${escapeHTML(p.id)}">Reject</button>
        ` : `<p>Admin note: ${escapeHTML(p.admin_note || "-")}</p>`}
      </article>
    `).join("");

    for (const el of list.querySelectorAll(".admin-screenshot")) {
      const path = el.dataset.path;
      if (!path) continue;

      const { data: signed, error: signedError } = await db.storage
        .from("payment-screenshots")
        .createSignedUrl(path, 300);

      if (!signedError && signed?.signedUrl) {
        const link = document.createElement("a");
        link.href = signed.signedUrl;
        link.target = "_blank";
        link.rel = "noopener";
        link.textContent = "View payment screenshot";
        el.appendChild(link);
      }
    }

    list.querySelectorAll(".approve-payment").forEach((button) => {
      button.addEventListener("click", () =>
        processAdminPayment(button.dataset.id, "approve")
      );
    });

    list.querySelectorAll(".reject-payment").forEach((button) => {
      button.addEventListener("click", () =>
        processAdminPayment(button.dataset.id, "reject")
      );
    });
  }

  async function processAdminPayment(paymentId, action) {
    const noteInput = document.querySelector(`[data-note="${paymentId}"]`);
    const note = noteInput?.value.trim() || null;

    const confirmed = confirm(
      action === "approve"
        ? "Have you verified this payment in your bank/UPI account? Approve only if money is received."
        : "Reject this payment submission?"
    );

    if (!confirmed) return;

    const functionName = action === "approve"
      ? "admin_approve_payment"
      : "admin_reject_payment";

    const { data, error } = await db.rpc(functionName, {
      p_payment_id: paymentId,
      p_note: note
    });

    if (error) {
      toast(error.message);
      return;
    }

    toast(data || "Payment updated.");
    await loadAdminPayments();
    await loadOrders();
    await loadMyPayments();
  }

  async function start() {
    if (!db) {
      showPublic();
      return toast("Supabase connection not found.");
    }

    const { data, error } = await db.auth.getSession();
    if (error) {
      showPublic();
      return toast(error.message);
    }

    if (data.session) {
      await showDashboard(data.session.user);
    } else {
      showPublic();
    }

    db.auth.onAuthStateChange((event, session) => {
      setTimeout(() => {
        if (session) showDashboard(session.user);
        else showPublic();
      }, 0);
    });
  }

  start();
});
