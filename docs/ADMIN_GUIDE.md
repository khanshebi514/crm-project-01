# SAI Platform — Admin Guide (for the software owner)

## Becoming the admin (one time)

**Automatic (recommended):** set the environment variable
`PLATFORM_ADMIN_EMAILS` to your email (in Vercel: Project → Settings →
Environment Variables), e.g. `PLATFORM_ADMIN_EMAILS=helpbanso@gmail.com`.
Any account registered with a listed email becomes a platform admin
automatically, and the grant is re-applied at every login. Then just
register, log in, and open **`/admin`**.

**Manual (alternative):**

1. Register your own account on the site normally (e.g. your email).
2. In the project folder, with `DATABASE_URL` set to your database, run:

   ```
   node scripts/make-admin.mjs --email your@email.com
   ```

   Other commands: `--list` shows current admins, `--remove <email>`
   revokes access.
3. Log in and open **`/admin`**. Only accounts with a PlatformAdmin row
   can open it — everyone else is redirected to their dashboard.

> After adding the Announcement tables, run `npx prisma db push` once so
> the new tables exist in your database (and `npx prisma generate`).

## What you can do in /admin

- **Overview** — total users, shops, active/trial subscriptions, and
  estimated monthly revenue, plus the newest shops and users.
- **Users** — search every registered account, see which shops they
  belong to, and **Activate / Deactivate** an account.
- **Tenants (Shops)** — every business with its owner, size (users,
  customers, products, sales) and current subscription. **Suspend**
  blocks a shop; **Activate** restores it.
- **Subscriptions** — per shop: **change the plan**, **change the
  status** (TRIALING / ACTIVE / PAST_DUE / CANCELED / EXPIRED /
  SUSPENDED), or **extend the period by N days** (use this when someone
  pays you manually by bank transfer or cash). Click **Apply**.
- **Plans** — the plans in the database with prices and how many
  subscriptions use each.
- **Audit Logs** — every admin change is recorded here automatically.
- **Announcements** — see below.

## Sending a notification to all users

1. Open **Admin → Announcements**.
2. Write a **title** and **message**, click **Send to All Users**.
3. The announcement appears immediately as a banner at the top of
   **every user's dashboard**. Each user can dismiss it with ✕ (it then
   never shows for them again). It stays for everyone else until you
   **Delete** it from the same page, which removes it for all.
4. The list shows how many users have dismissed each announcement.

This is an in-app notification. Email or WhatsApp broadcasts are not
built yet — they need an email/messaging provider account first.
