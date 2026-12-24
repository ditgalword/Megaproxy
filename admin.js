
document.addEventListener("DOMContentLoaded", () => {
  const db = window.supabaseClient;
  const $ = (id) => document.getElementById(id);
  let currentUser = null;

  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#039;"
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

  async function requireAdmin(user) {
    const { data, error } = await db.rpc("is_megaproxy_admin");

    if (error || data !== true) {
      await db.auth.signOut();
      currentUser = null;
      $("adminDashboard").hidden = true;
      $("adminLoginCard").hidden = false;
      msg("adminLoginMessage", "Admin access denied.");
      return false;
    }

    currentUser = user;
    $("adminLoginCard").hidden = true;
    $("adminDashboard").hidden = false;
    $("adminIdentity").textContent = "Admin ID: MEGAADMIN8626";

    await Promise.all([loadSettings(), loadPayments()]);
    return true;
  }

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

  $("refreshAdminPayments").addEventListener("click", loadPayments);

  async function loadPayments() {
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

    list.innerHTML = data.map(p => `
      <article class="card">
        <h3>Payment ₹${esc(p.amount)}</h3>
        <p>Payment ID: ${esc(p.id)}</p>
        <p>Order ID: ${esc(p.order_id)}</p>
        <p>Customer ID: ${esc(p.user_id)}</p>
        <p>UTR: ${esc(p.utr)}</p>
        <p>Status: ${esc(p.status)}</p>
        <p>${esc(new Date(p.created_at).toLocaleString())}</p>
        <div class="admin-screenshot" data-path="${esc(p.screenshot_url || "")}"></div>
        ${p.status === "pending" ? `
          <input class="admin-note" data-note="${esc(p.id)}" placeholder="Admin note (optional)">
          <button class="btn-primary approve-payment" data-id="${esc(p.id)}">Approve</button>
          <button class="btn-outline reject-payment" data-id="${esc(p.id)}">Reject</button>
        ` : `<p>Admin note: ${esc(p.admin_note || "-")}</p>`}
      </article>
    `).join("");

    for (const el of list.querySelectorAll(".admin-screenshot")) {
      const path = el.dataset.path;
      if (!path) continue;

      const { data: signed, error: signError } = await db.storage
        .from("payment-screenshots")
        .createSignedUrl(path, 300);

      if (!signError && signed?.signedUrl) {
        const a = document.createElement("a");
        a.href = signed.signedUrl;
        a.target = "_blank";
        a.rel = "noopener";
        a.textContent = "View payment screenshot";
        el.appendChild(a);
      }
    }

    list.querySelectorAll(".approve-payment").forEach(b =>
      b.addEventListener("click", () => processPayment(b.dataset.id, "approve"))
    );

    list.querySelectorAll(".reject-payment").forEach(b =>
      b.addEventListener("click", () => processPayment(b.dataset.id, "reject"))
    );
  }

  async function processPayment(id, action) {
    const note = document.querySelector(`[data-note="${id}"]`)?.value.trim() || null;

    const question = action === "approve"
      ? "Bank/UPI account में पैसा प्राप्त होने की पुष्टि कर ली है? Approve करें?"
      : "इस Payment को Reject करना चाहते हैं?";

    if (!confirm(question)) return;

    const { data, error } = await db.rpc(
      action === "approve" ? "admin_approve_payment" : "admin_reject_payment",
      { p_payment_id: id, p_note: note }
    );

    if (error) {
      toast(error.message);
      return;
    }

    toast(data || "Payment updated.");
    await loadPayments();
  }

  // Separate Admin Login using User ID and Admin Password
  $("adminLoginForm").addEventListener("submit", async (e) => {
    e.preventDefault();

    const button = $("adminLoginButton");
    const loginInput = $("adminLoginId") || $("adminEmail");

    const loginId = loginInput?.value.trim();
    const password = $("adminPassword").value;

    if (!loginId || !password) {
      msg("adminLoginMessage", "Enter Admin ID and Password.");
      return;
    }

    button.disabled = true;
    msg("adminLoginMessage", "Verifying Admin Login...");

    try {
      const { data, error } = await db.functions.invoke("bright-function", {
        body: {
          login_id: loginId,
          password: password
        }
      });

      if (error) throw error;

      if (!data?.access_token || !data?.refresh_token) {
        throw new Error(data?.error || "Admin Login failed.");
      }

      const { data: sessionData, error: sessionError } =
        await db.auth.setSession({
          access_token: data.access_token,
          refresh_token: data.refresh_token
        });

      if (sessionError) throw sessionError;

      if (!sessionData.user) {
        throw new Error("Admin session could not be created.");
      }

      const success = await requireAdmin(sessionData.user);

      if (success) {
        $("adminLoginForm").reset();
        toast("Admin Login Successful.");
      }

    } catch (error) {
      msg(
        "adminLoginMessage",
        error.message || "Invalid Admin ID or Password."
      );
    } finally {
      button.disabled = false;
    }
  });

  $("adminLogout").addEventListener("click", async () => {
    await db.auth.signOut();
    currentUser = null;
    $("adminDashboard").hidden = true;
    $("adminLoginCard").hidden = false;
    $("adminLoginForm").reset();
    msg("adminLoginMessage", "Logged out successfully.");
  });

  (async () => {
    const { data } = await db.auth.getSession();

    if (data.session) {
      await requireAdmin(data.session.user);
    }
  })();
});
