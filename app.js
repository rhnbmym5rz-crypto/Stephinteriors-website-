(() => {
  const $ = (s) => document.querySelector(s);
  $("#year").textContent = new Date().getFullYear();
  $("#menuToggle").addEventListener("click", () => $("#mainNav").classList.toggle("open"));
  document.querySelectorAll("#mainNav a").forEach(a => a.addEventListener("click", () => $("#mainNav").classList.remove("open")));

  const cfg = window.STEPHINTERIORS_CONFIG || {};
  const configured = cfg.supabaseUrl && cfg.supabaseAnonKey &&
    !cfg.supabaseUrl.includes("PASTE_") && !cfg.supabaseAnonKey.includes("PASTE_");
  let db = null;
  if (configured && window.supabase) db = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);

  async function loadPublicContent() {
    if (!db) return;
    const [services, projects] = await Promise.all([
      db.from("services").select("id,title,description,sort_order").eq("is_published", true).order("sort_order"),
      db.from("projects").select("id,title,category,image_url,description").eq("is_published", true).order("created_at", {ascending:false})
    ]);
    if (!services.error && services.data?.length) {
      $("#serviceGrid").innerHTML = services.data.map((s,i)=>`<article class="service-card"><b>${String(i+1).padStart(2,"0")}</b><h3>${escapeHtml(s.title)}</h3><p>${escapeHtml(s.description || "")}</p></article>`).join("");
    }
    if (!projects.error && projects.data?.length) {
      $("#projectGrid").innerHTML = projects.data.map(p=>`<article class="project-card"><img src="${safeUrl(p.image_url)}" alt="${escapeHtml(p.title)}" loading="lazy"><div><span>${escapeHtml(p.category || "PROJECT")}</span><h3>${escapeHtml(p.title)}</h3></div></article>`).join("");
    }
  }
  function escapeHtml(v) { return String(v ?? "").replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
  function safeUrl(v) { try { const u=new URL(v); return ["https:","http:"].includes(u.protocol) ? u.href : ""; } catch { return ""; } }
  loadPublicContent();

  $("#quoteForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const enquiry = {
      customer_name: String(form.get("name")).trim(),
      phone: String(form.get("phone")).trim(),
      email: String(form.get("email") || "").trim() || null,
      service: String(form.get("service")),
      message: String(form.get("message")).trim()
    };
    const feedback = $("#formFeedback");
    const button = e.currentTarget.querySelector("button");
    button.disabled = true; button.textContent = "Sending…";
    if (db) {
      const { error } = await db.from("enquiries").insert(enquiry);
      if (!error) {
        feedback.textContent = "Thank you. Your enquiry has been sent to Stephinteriors.";
        e.currentTarget.reset(); button.disabled=false; button.textContent="Send enquiry ↗"; return;
      }
      console.error("Enquiry submission failed:", error.message);
    }
    // WhatsApp fallback if Supabase has not been configured or the database is unreachable.
    const msg = `Hello Stephinteriors,\nI would like to make an enquiry.\nName: ${enquiry.customer_name}\nPhone: ${enquiry.phone}\nEmail: ${enquiry.email || "Not supplied"}\nService: ${enquiry.service}\nProject: ${enquiry.message}`;
    feedback.textContent = "Opening WhatsApp so you can send your enquiry directly.";
    window.open("https://wa.me/2347033462357?text="+encodeURIComponent(msg), "_blank", "noopener");
    button.disabled=false; button.textContent="Send enquiry ↗";
  });
})();