
(() => {
  const $ = s => document.querySelector(s);
  const cfg = window.STEPHINTERIORS_CONFIG || {};

  const ready =
    cfg.supabaseUrl &&
    cfg.supabaseAnonKey &&
    !cfg.supabaseUrl.includes("PASTE_") &&
    !cfg.supabaseAnonKey.includes("PASTE_");

  let db = null;
  let currentUser = null;

  const loginPanel = $("#loginPanel");
  const dashboard = $("#dashboard");
  const resetPanel = $("#resetPanel");

  function say(el, msg) {
    if (el) el.textContent = msg;
  }

  function escapeHtml(v) {
    return String(v ?? "").replace(/[&<>"']/g, c => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[c]));
  }

  function safeUrl(v) {
    try {
      const u = new URL(v);
      return ["https:", "http:"].includes(u.protocol) ? u.href : "";
    } catch {
      return "";
    }
  }

  if (!ready || !window.supabase) {
    say($("#loginMessage"), "Setup required: check config.js.");
    return;
  }

  db = window.supabase.createClient(
    cfg.supabaseUrl,
    cfg.supabaseAnonKey
  );

  async function checkSession() {
    const { data: { session } } = await db.auth.getSession();

    if (session) {
      await showDashboard(session.user);
    }
  }

  async function showDashboard(user) {
    const { data: admin, error } = await db
      .from("admin_users")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error || !admin) {
      await db.auth.signOut();
      loginPanel.hidden = false;
      dashboard.hidden = true;
      resetPanel.hidden = true;
      say($("#loginMessage"), "This account is not authorised as a Stephinteriors administrator.");
      return;
    }

    currentUser = user;
    loginPanel.hidden = true;
    dashboard.hidden = false;
    resetPanel.hidden = true;

    say($("#signedInAs"), "Signed in as " + user.email);

    await refreshAll();
  }

  async function refreshAll() {
    const [enquiries, projects] = await Promise.all([
      db.from("enquiries").select("*").order("created_at", { ascending: false }),
      db.from("projects").select("*").order("created_at", { ascending: false })
    ]);

    if (enquiries.error) {
      console.error(enquiries.error);
      say($("#loginMessage"), "Could not load enquiries. Check database setup.");
      return;
    }

    const rows = enquiries.data || [];

    $("#newCount").textContent =
      rows.filter(x => x.status === "new").length;

    $("#allCount").textContent = rows.length;

    $("#projectCount").textContent =
      (projects.data || []).filter(x => x.is_published).length;

    $("#enquiryRows").innerHTML = rows.length
      ? rows.map(x => `
        <tr>
          <td>${new Date(x.created_at).toLocaleDateString()}</td>
          <td>${escapeHtml(x.customer_name)}<br>
            <small>${escapeHtml(x.email || "")}</small>
          </td>
          <td><a href="tel:${escapeHtml(x.phone)}">${escapeHtml(x.phone)}</a></td>
          <td><b>${escapeHtml(x.service)}</b><br>${escapeHtml(x.message)}</td>
          <td>
            <select data-status-id="${x.id}">
              <option value="new" ${x.status === "new" ? "selected" : ""}>New</option>
              <option value="contacted" ${x.status === "contacted" ? "selected" : ""}>Contacted</option>
              <option value="completed" ${x.status === "completed" ? "selected" : ""}>Completed</option>
            </select>
          </td>
        </tr>
      `).join("")
      : '<tr><td colspan="5">No enquiries yet.</td></tr>';

    $("#enquiryRows")
      .querySelectorAll("[data-status-id]")
      .forEach(sel => {
        sel.addEventListener("change", async () => {
          const { error } = await db
            .from("enquiries")
            .update({ status: sel.value })
            .eq("id", sel.dataset.statusId);

          if (error) {
            alert("Could not update status: " + error.message);
          }
        });
      });

    if (projects.error) {
      console.error(projects.error);
      return;
    }

    const items = projects.data || [];

    $("#adminProjects").innerHTML = items.length
      ? items.map(p => `
        <article class="admin-project">
          <img src="${safeUrl(p.image_url)}" alt="">
          <strong>${escapeHtml(p.title)}</strong>
          <button data-delete-project="${p.id}">Delete project</button>
        </article>
      `).join("")
      : '<p class="admin-empty">No projects uploaded yet.</p>';

    $("#adminProjects")
      .querySelectorAll("[data-delete-project]")
      .forEach(btn => {
        btn.addEventListener("click", () =>
          deleteProject(btn.dataset.deleteProject)
        );
      });
  }

  async function deleteProject(id) {
    if (!confirm("Delete this project from the website?")) return;

    const { error } = await db
      .from("projects")
      .delete()
      .eq("id", id);

    if (error) {
      alert("Delete failed: " + error.message);
      return;
    }

    await refreshAll();
  }

  // Normal administrator sign-in
  $("#loginForm").addEventListener("submit", async e => {
    e.preventDefault();

    say($("#loginMessage"), "Signing in…");

    const { data, error } = await db.auth.signInWithPassword({
      email: $("#email").value.trim(),
      password: $("#password").value
    });

    if (error) {
      say($("#loginMessage"), "Sign in failed. Check your email and password.");
      return;
    }

    await showDashboard(data.user);
  });

  // Send password recovery email
  $("#forgotPasswordBtn").addEventListener("click", async () => {
    const email = $("#email").value.trim();

    if (!email) {
      say($("#loginMessage"), "Enter your administrator email first.");
      $("#email").focus();
      return;
    }

    say($("#loginMessage"), "Sending password reset email…");

    const { error } = await db.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + "/admin.html"
    });

    if (error) {
      say($("#loginMessage"), "Could not send reset email: " + error.message);
      return;
    }

    say($("#loginMessage"), "Password reset email sent. Check your inbox and open the latest link.");
  });

  // Save the new password
  $("#resetPasswordForm").addEventListener("submit", async e => {
    e.preventDefault();

    const password = $("#newPassword").value;
    const confirmPassword = $("#confirmPassword").value;

    if (password.length < 8) {
      say($("#resetMessage"), "Use at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      say($("#resetMessage"), "Your passwords do not match.");
      return;
    }

    say($("#resetMessage"), "Updating your password…");

    const { data, error } = await db.auth.updateUser({
      password: password
    });

    if (error) {
      say($("#resetMessage"), "Password update failed: " + error.message);
      return;
    }

    say($("#resetMessage"), "Password updated successfully.");

    $("#resetPasswordForm").reset();

    await showDashboard(data.user);
  });

  // Sign out
  $("#logoutBtn").addEventListener("click", async () => {
    await db.auth.signOut();
    currentUser = null;
    dashboard.hidden = true;
    resetPanel.hidden = true;
    loginPanel.hidden = false;
  });

  $("#refreshBtn").addEventListener("click", refreshAll);

  // Upload a portfolio project
  $("#projectForm").addEventListener("submit", async e => {
    e.preventDefault();

    const msg = $("#projectMessage");
    const file = $("#projectImage").files[0];

    if (!file) {
      say(msg, "Choose an image first.");
      return;
    }

    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    ) {
      say(msg, "Use JPG, PNG or WebP under 5 MB.");
      return;
    }

    const btn = e.currentTarget.querySelector("button");
    btn.disabled = true;

    say(msg, "Uploading image…");

    const ext = file.name.split(".").pop().toLowerCase();
    const path = `${crypto.randomUUID()}.${ext}`;

    const upload = await db.storage
      .from("project-images")
      .upload(path, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type
      });

    if (upload.error) {
      say(msg, "Image upload failed: " + upload.error.message);
      btn.disabled = false;
      return;
    }

    const { data: { publicUrl } } = db.storage
      .from("project-images")
      .getPublicUrl(path);

    const { error } = await db.from("projects").insert({
      title: $("#projectTitle").value.trim(),
      category: $("#projectCategory").value.trim(),
      description: $("#projectDescription").value.trim(),
      image_url: publicUrl,
      storage_path: path,
      is_published: true
    });

    if (error) {
      say(msg, "Project save failed: " + error.message);
      await db.storage.from("project-images").remove([path]);
    } else {
      say(msg, "Project uploaded and published.");
      e.currentTarget.reset();
      await refreshAll();
    }

    btn.disabled = false;
  });

  // Detect when the recovery link has been opened
  db.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") {
      loginPanel.hidden = true;
      dashboard.hidden = true;
      resetPanel.hidden = false;
      say($("#resetMessage"), "Enter and confirm your new password.");
    } else if (event === "SIGNED_OUT" || !session) {
      dashboard.hidden = true;
      resetPanel.hidden = true;
      loginPanel.hidden = false;
    }
  });

  checkSession();
})();
