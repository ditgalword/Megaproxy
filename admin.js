
document.addEventListener("DOMContentLoaded", () => {
  const db = window.supabaseClient;
  const $ = (id) => document.getElementById(id);

  let currentUser = null;

  const esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, c => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    }[c]));

  const msg = (id, value) => {
    const el = $(id);
    if (el) el.textContent = value;
  };

  const toast = (value) => {
    const el = $("toast");
    if (el) {
      el.textContent = value;
      el.classList.add("show");
      setTimeout(() => el.classList.remove("show"), 3500);
    } else {
      alert(value);
    }
  };

  // CHECK ADMIN ACCESS
  async function requireAdmin(user) {
    const { data, error } = await db.rpc("is_megaproxy_admin");

    if (error || data !== true) {
      await db.auth.signOut();
      currentUser = null;

      $("adminDashboard").hidden = true;
      $("adminLoginCard").hidden = false;

      msg(
        "adminLoginMessage",
        "Access denied. This account is not an authorized administrator."
      );
      return false;
    }

    currentUser = user;

    $("adminLoginCard").hidden = true;
    $("adminDashboard").hidden = false;

    $("adminIdentity").textContent =
      "Signed in as " + (user.email || "Administrator");

    await Promise.all([
      loadSettings(),
      loadPayments()
    ]);

    return true;
  }

  // LOAD UPI SETTINGS
  async function loadSettings() {
    const { data, error } = await db
      .from("payment_settings")
      .select("upi_id,payee_name,instructions,qr_code_url")
      .eq("id", 1)
      .single();

    if (error) {
      msg("adminSettingsMessage", error.message);
      return;
    }

    $("adminUpiId").value = data.upi_id || "";
    $("adminPayeeName").value = data.payee_name || "";
    $("adminInstructions").value = data.instructions || "";
    $("adminQrUrl").value = data.qr_code_url || "";
  }

  // SAVE UPI SETTINGS
  $("paymentSettingsForm").addEventListener("submit", async (e) => {
    e.preventDefault();

    msg("adminSettingsMessage", "Saving...");

    const values = {
      upi_id: $("adminUpiId").value.trim(),
      payee_name: $("adminPayeeName").value.trim(),
      instructions: $("adminInstructions").value.trim(),
      qr_code_url: $("adminQrUrl").value.trim() || null,
      updated_at: new Date().toISOString()
    };

    if (!values.upi_id || values.upi_id.startsWith("CHANGE-ME")) {
      msg("adminSettingsMessage", "Enter your real UPI ID.");
      return;
    }

    const { error } = await db
      .from("payment_settings")
      .update(values)
      .eq("id", 1);

    if (error) {
      msg("adminSettingsMessage", error.message);
      return;
    }

    msg("adminSettingsMessage", "Payment settings saved.");
    toast("UPI settings updated.");
  });

  // REFRESH PAYMENTS
  $("refreshAdminPayments").addEventListener("click", loadPayments);

  // LOAD CUSTOMER PAYMENTS
  async function loadPayments() {
    const list = $("adminPaymentsList");
    list.textContent = "Loading payments...";

    const { data, error } = await db
      .from("payment_submissions")
      .select(
        "id,order_id,user_id,amount,utr,status,admin_note,screenshot_url,created_at"
      )
      .order("created_at", { ascending: false });

    if (error) {
      list.textContent = error.message;
      return;
    }

    if (!data || !data.length) {
      list.textContent = "No payment submissions.";
      return;
    }

    list.innerHTML = data.map(p => `
      <article class="card">
        <h3>Payment ₹${esc(p.amount)}</h3>
        <p>Payment ID: ${esc(p.id)}</p>
        <p>Order ID: ${esc(p.order_id)}</p>
        <p>Customer ID: ${esc(p.user_id)}</p>
        <p>UTR: ${esc(p.utr)}</p>
        <p>Status: ${esc(p.status)}</p>
        <p>${esc(new Date(p.created_at).toLocaleString())}</p>

        <div class="admin-screenshot"
             data-path="${esc(p.screenshot_url || "")}">
        </div>

        ${
          p.status === "pending"
            ? `
              <input
                class="admin-note"
                data-note="${esc(p.id)}"
                placeholder="Admin note (optional)"
              >

              <button
                class="btn-primary approve-payment"
                data-id="${esc(p.id)}">
                Approve
              </button>

              <button
                class="btn-outline reject-payment"
                data-id="${esc(p.id)}">
                Reject
              </button>
            `
            : `
              <p>Admin note: ${esc(p.admin_note || "-")}</p>
            `
        }
      </article>
    `).join("");

    // LOAD PRIVATE SCREENSHOTS
    for (const el of list.querySelectorAll(".admin-screenshot")) {
      const path = el.dataset.path;

      if (!path) continue;

      const { data: signed, error: imageError } = await db
        .storage
        .from("payment-screenshots")
        .createSignedUrl(path, 300);

      if (imageError) {
        el.textContent = "Screenshot unavailable.";
        continue;
      }

      if (signed?.signedUrl) {
        const a = document.createElement("a");
        a.href = signed.signedUrl;
        a.target = "_blank";
        a.rel = "noopener";
        a.textContent = "View payment screenshot";
        el.appendChild(a);
      }
    }

    list.querySelectorAll(".approve-payment").forEach(button => {
      button.addEventListener("click", () =>
        processPayment(button.dataset.id, "approve")
      );
    });

    list.querySelectorAll(".reject-payment").forEach(button => {
      button.addEventListener("click", () =>
        processPayment(button.dataset.id, "reject")
      );
    });
  }

  // APPROVE / REJECT PAYMENT
  async function processPayment(id, action) {
    const note =
      document.querySelector(`[data-note="${id}"]`)?.value.trim() || null;

    const warning = action === "approve"
      ? "Verify money is received in your bank/UPI account before approval. Continue?"
      : "Reject this payment submission?";

    if (!confirm(warning)) return;

    const { data, error } = await db.rpc(
      action === "approve"
        ? "admin_approve_payment"
        : "admin_reject_payment",
      {
        p_payment_id: id,
        p_note: note
      }
    );

    if (error) {
      toast(error.message);
      return;
    }

    toast(data || "Payment updated.");
    await loadPayments();
  }

  // ADMIN LOGIN USING ADMIN ID
  $("adminLoginForm").addEventListener("submit", async (e) => {
    e.preventDefault();

    const button = $("adminLoginButton");
    button.disabled = true;

    msg("adminLoginMessage", "Checking admin access...");

    try {
      const loginId = $("adminEmail")?.value.trim() || "MEGAADMIN8626";
      const password = $("adminPassword").value;

      if (loginId !== "MEGAADMIN8626") {
        msg("adminLoginMessage", "Invalid Admin User ID.");
        return;
      }

      const { data, error } = await db.functions.invoke(
        "bright-function",
        {
          body: {
            login_id: loginId,
            password: password
          }
        }
      );

      if (error || !data?.access_token || !data?.refresh_token) {
        let detail = data?.error || "";
        if (!detail && error?.context && typeof error.context.clone === "function") {
          try {
            const body = await error.context.clone().json();
            detail = body?.error || body?.message || "";
          } catch (_) {}
        }
        msg("adminLoginMessage", detail || error?.message || "Admin login failed.");
        return;
      }

      const { data: sessionData, error: sessionError } =
        await db.auth.setSession({
          access_token: data.access_token,
          refresh_token: data.refresh_token
        });

      if (sessionError || !sessionData.user) {
        msg(
          "adminLoginMessage",
          sessionError?.message || "Session creation failed."
        );
        return;
      }

      await requireAdmin(sessionData.user);

    } catch (err) {
      msg("adminLoginMessage", err.message || "Login failed.");
    } finally {
      button.disabled = false;
    }
  });

  // ADMIN FORGOT PASSWORD
  $("adminForgotPassword").addEventListener("click", async () => {
    const button = $("adminForgotPassword");
    button.disabled = true;
    msg("adminLoginMessage", "Admin password reset link भेजा जा रहा है...");
    try {
      const redirectTo = window.location.origin + "/reset-password.html?admin=1";
      const { error } = await db.auth.resetPasswordForEmail(
        "megaproxyadmin@gmail.com",
        { redirectTo }
      );
      if (error) throw error;
      msg("adminLoginMessage", "अगर Admin email registered है, तो reset link भेज दिया गया है। Inbox और Spam folder देखें।");
    } catch (error) {
      msg("adminLoginMessage", error.message || "Reset link भेजा नहीं जा सका।");
    } finally {
      button.disabled = false;
    }
  });

  // ADMIN LOGOUT
  $("adminLogout").addEventListener("click", async () => {
    await db.auth.signOut();

    currentUser = null;

    $("adminDashboard").hidden = true;
    $("adminLoginCard").hidden = false;
    $("adminLoginForm").reset();

    msg("adminLoginMessage", "You have logged out.");
  });

  // RESTORE EXISTING ADMIN SESSION
  (async () => {
    const { data, error } = await db.auth.getSession();

    if (!error && data.session) {
      await requireAdmin(data.session.user);
    }
  })();
});
