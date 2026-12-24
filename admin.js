(() => {
  const $ = s => document.querySelector(s);
  const cfg = window.STEPHINTERIORS_CONFIG || {};
  const ready = cfg.supabaseUrl && cfg.supabaseAnonKey && !cfg.supabaseUrl.includes("PASTE_") && !cfg.supabaseAnonKey.includes("PASTE_");
  let db = null, currentUser = null;
  const loginPanel=$("#loginPanel"), dashboard=$("#dashboard");
  function say(el,msg){el.textContent=msg;}
  function escapeHtml(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
  function safeUrl(v){try{const u=new URL(v);return ["https:","http:"].includes(u.protocol)?u.href:"";}catch{return "";}}
  if(!ready || !window.supabase){say($("#loginMessage"),"Setup required: add your Supabase URL and publishable key to config.js.");return;}
  db=window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey);

  async function checkSession(){
    const {data:{session}}=await db.auth.getSession();
    if(session) await showDashboard(session.user);
  }
  async function showDashboard(user){
    // Database RLS independently enforces this administrator check. Hiding UI is not security.
    const {data:admin,error}=await db.from("admin_users").select("user_id").eq("user_id",user.id).maybeSingle();
    if(error || !admin){await db.auth.signOut();loginPanel.hidden=false;dashboard.hidden=true;say($("#loginMessage"),"This account is not authorised as a Stephinteriors administrator.");return;}
    currentUser=user;loginPanel.hidden=true;dashboard.hidden=false;say($("#signedInAs"),"Signed in as "+user.email);
    await refreshAll();
  }
  async function refreshAll(){
    const [enquiries,projects]=await Promise.all([
      db.from("enquiries").select("*").order("created_at",{ascending:false}),
      db.from("projects").select("*").order("created_at",{ascending:false})
    ]);
    if(enquiries.error){console.error(enquiries.error);say($("#loginMessage"),"Could not load enquiries. Check database setup.");return;}
    const rows=enquiries.data||[];
    $("#newCount").textContent=rows.filter(x=>x.status==="new").length;
    $("#allCount").textContent=rows.length;
    $("#projectCount").textContent=(projects.data||[]).filter(x=>x.is_published).length;
    $("#enquiryRows").innerHTML=rows.length?rows.map(x=>`<tr><td>${new Date(x.created_at).toLocaleDateString()}</td><td>${escapeHtml(x.customer_name)}<br><small>${escapeHtml(x.email||"")}</small></td><td><a href="tel:${escapeHtml(x.phone)}">${escapeHtml(x.phone)}</a></td><td><b>${escapeHtml(x.service)}</b><br>${escapeHtml(x.message)}</td><td><select data-status-id="${x.id}"><option value="new" ${x.status==="new"?"selected":""}>New</option><option value="contacted" ${x.status==="contacted"?"selected":""}>Contacted</option><option value="completed" ${x.status==="completed"?"selected":""}>Completed</option></select></td></tr>`).join(""):'<tr><td colspan="5">No enquiries yet.</td></tr>';
    $("#enquiryRows").querySelectorAll("[data-status-id]").forEach(sel=>sel.addEventListener("change",async()=>{const {error}=await db.from("enquiries").update({status:sel.value}).eq("id",sel.dataset.statusId);if(error)alert("Could not update status: "+error.message);}));
    if(projects.error){console.error(projects.error);return;}
    const items=projects.data||[];
    $("#adminProjects").innerHTML=items.length?items.map(p=>`<article class="admin-project"><img src="${safeUrl(p.image_url)}" alt=""><strong>${escapeHtml(p.title)}</strong><button data-delete-project="${p.id}">Delete project</button></article>`).join(""):'<p class="admin-empty">No projects uploaded yet.</p>';
    $("#adminProjects").querySelectorAll("[data-delete-project]").forEach(btn=>btn.addEventListener("click",()=>deleteProject(btn.dataset.deleteProject)));
  }
  async function deleteProject(id){
    if(!confirm("Delete this project from the website?"))return;
    const {error}=await db.from("projects").delete().eq("id",id);
    if(error){alert("Delete failed: "+error.message);return;} await refreshAll();
  }
  $("#loginForm").addEventListener("submit",async e=>{
    e.preventDefault();say($("#loginMessage"),"Signing in…");
    const {data,error}=await db.auth.signInWithPassword({email:$("#email").value.trim(),password:$("#password").value});
    if(error){say($("#loginMessage"),"Sign in failed. Check your email and password.");return;}
    await showDashboard(data.user);
  });
  $("#logoutBtn").addEventListener("click",async()=>{await db.auth.signOut();currentUser=null;dashboard.hidden=true;loginPanel.hidden=false;});
  $("#refreshBtn").addEventListener("click",refreshAll);
  $("#projectForm").addEventListener("submit",async e=>{
    e.preventDefault();const msg=$("#projectMessage"),file=$("#projectImage").files[0];
    if(!file){say(msg,"Choose an image first.");return;}
    if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>5*1024*1024){say(msg,"Use JPG, PNG or WebP under 5 MB.");return;}
    const btn=e.currentTarget.querySelector("button");btn.disabled=true;say(msg,"Uploading image…");
    const ext=file.name.split(".").pop().toLowerCase(),path=`${crypto.randomUUID()}.${ext}`;
    const upload=await db.storage.from("project-images").upload(path,file,{cacheControl:"3600",upsert:false,contentType:file.type});
    if(upload.error){say(msg,"Image upload failed: "+upload.error.message);btn.disabled=false;return;}
    const {data:{publicUrl}}=db.storage.from("project-images").getPublicUrl(path);
    const {error}=await db.from("projects").insert({title:$("#projectTitle").value.trim(),category:$("#projectCategory").value.trim(),description:$("#projectDescription").value.trim(),image_url:publicUrl,storage_path:path,is_published:true});
    if(error){say(msg,"Project save failed: "+error.message);await db.storage.from("project-images").remove([path]);}
    else{say(msg,"Project uploaded and published.");e.currentTarget.reset();await refreshAll();}
    btn.disabled=false;
  });
  db.auth.onAuthStateChange((_event,session)=>{if(!session){dashboard.hidden=true;loginPanel.hidden=false;}});
  checkSession();
})();