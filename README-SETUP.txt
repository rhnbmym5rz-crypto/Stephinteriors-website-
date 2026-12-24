STEPHINTERIORS — WEBSITE + PRIVATE ADMIN STARTER
=================================================

WHAT IS INCLUDED
- index.html: public premium luxury website
- admin.html: private admin sign-in and dashboard
- styles.css / admin.css: styling
- app.js: public content and quotation form
- admin.js: secure sign-in, enquiries and project management
- config.js: your Supabase connection settings
- schema.sql: database tables, Row Level Security and image bucket setup

IMPORTANT SECURITY NOTES
1. The browser uses only your Supabase project URL and publishable key (or legacy anon key).
2. NEVER paste a Supabase service_role key or secret key into config.js or any browser file.
3. The database uses Row Level Security. Enquiries are insert-only for the public; only your admin account can read them.
4. Do not share your admin password. Turn on email confirmation and use a strong unique password.
5. This is a practical starter system. Before a large paid advertising campaign, add CAPTCHA/anti-spam and test the live setup.

STEP 1 — CREATE SUPABASE PROJECT
1. Visit https://supabase.com and create an account.
2. Create a new project named stephinteriors. Choose a strong database password and keep it private.
3. Choose a region close to your expected customers if available.
4. Wait for the project to finish provisioning.
5. Open Project Settings / API (or Connect) and copy:
   - Project URL
   - Publishable key (or legacy anon public key)
6. Open config.js and replace the two PASTE_... placeholders.
   Do not use the service_role / secret key.

STEP 2 — CREATE YOUR DATABASE
1. In Supabase, open SQL Editor > New query.
2. Open schema.sql from this folder, copy all of it, paste into SQL Editor.
3. Run the script.
4. Confirm the tables admin_users, services, projects and enquiries exist.
5. Confirm the Storage bucket project-images exists.

STEP 3 — CREATE YOUR PRIVATE ADMIN ACCOUNT
1. In Supabase, open Authentication > Users.
2. Add a user manually (or invite a user) using an email address only you control.
3. Set a strong password and confirm/verify the user as required by your Auth settings.
4. Copy that user's UUID from the Users table.
5. In SQL Editor run this, replacing the UUID with your actual user UUID:

   insert into public.admin_users (user_id)
   values ('PASTE-YOUR-AUTH-USER-UUID-HERE');

6. Only add people you trust to admin_users. Anyone not in this table is denied admin access.
7. Open Authentication URL Configuration and add your eventual website URL to Site URL / Redirect URLs as appropriate.

STEP 4 — TEST LOCALLY
1. Open index.html in a browser to preview the design. Some browsers restrict scripts on file://; if so, use a local server.
2. Easiest on Mac: open Terminal, cd into this folder, then run:
   python3 -m http.server 8000
3. Visit http://localhost:8000
4. Visit http://localhost:8000/admin.html to test admin sign-in.
5. Submit a test enquiry and confirm it appears in the dashboard.
6. Upload a test project photo from the dashboard and confirm it appears in the public gallery.

STEP 5 — PUBLISH WITH VERCEL
1. Create a GitHub account at https://github.com if you do not have one.
2. Create a private repository called stephinteriors-website.
3. Upload all files in this folder to the repository root.
4. Create a Vercel account at https://vercel.com and choose Add New > Project.
5. Import the GitHub repository.
6. For this plain HTML project, use Framework Preset: Other. Build command: leave blank. Output directory: leave blank or use ./ as prompted.
7. Deploy. Vercel will provide a temporary *.vercel.app address.
8. Test the public site, admin login, enquiries and image upload on the deployed address.

STEP 6 — BUY AND CONNECT YOUR DOMAIN
Suggested name to check first: stephinteriors.com
Also consider stephinteriors.ng or stephinteriors.com.ng if the .com is unavailable.
Availability is not guaranteed until the registrar checkout confirms it.
You can compare:
- Truehost .com: https://truehost.com.ng/domains/tld/com/
- Hostinger .com: https://www.hostinger.com/ng/tld/com-domain
Register the domain in an account and email you control. Enable auto-renewal and two-factor authentication.
In Vercel: Project > Settings > Domains > add your domain.
Vercel will show the exact DNS records to add at your registrar. Copy those exact values; do not guess them.
Keep existing email MX records if you use the domain for email. Verify the domain in Vercel and wait for SSL/HTTPS.

STEP 7 — UPDATE SUPABASE AUTH URLS
After the domain is live, go to Supabase Authentication URL Configuration:
- Set Site URL to https://YOUR-DOMAIN
- Add https://YOUR-DOMAIN/** to allowed redirect URLs if needed.
Save and test admin login again.

HOW TO USE THE ADMIN DASHBOARD
- Visit https://YOUR-DOMAIN/admin.html
- Sign in with your Supabase admin email/password.
- Review customer enquiries and change status to New / Contacted / Completed.
- Upload project images (JPG, PNG, WebP; max 5 MB).
- Delete projects that should no longer appear.
- Public visitors cannot see customer enquiry records.

DOMAIN / COST NOTES
- Domain registration and renewal are paid separately to the registrar.
- Supabase and Vercel have free tiers and paid tiers; limits and prices can change.
- Confirm current prices and usage limits before subscribing.
- You own and control the registrar, Supabase and Vercel accounts. Do not send passwords, OTPs or secret keys to anyone.

SUPPORT CHECKLIST
If enquiries do not save, check the Supabase browser console and ensure schema.sql ran successfully.
If admin login works but dashboard says unauthorised, verify the UUID in public.admin_users exactly matches the Supabase Auth user UUID.
If photos fail, confirm the project-images bucket and storage policies exist.
If a domain does not resolve, use the exact DNS records shown by Vercel and allow time for DNS propagation.
