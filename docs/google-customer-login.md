# Google login

Google login uses the free Nextend Social Login and Register plugin, pinned in
`.wordpress/plugins/nextend-facebook-connect/`. The theme supplies button placement,
WooCommerce customer creation and cart integration through Nextend's public hooks.
Nextend owns OAuth, session state, provider identity mapping, automatic email matching,
linking and unlinking. Its native exporter and the theme's privacy integration cover the
linked identity; the theme erases links through Nextend's public provider API.

Google Business Profile, menu synchronization and customer login use the same OAuth web client.
Owner authorization and customer sign-in remain separate grants with their own scopes; customer
login never uses the owner's Business Profile refresh token.
The theme no longer depends on `google/apiclient` for customer authentication.

## Configuration

Use the original **Minomarkt WordPress Google integrations** client for all environments. Keep
the business callback `https://minomarkt.nl/wp-admin/admin-post.php?action=mino_google_callback`,
the production login callback `https://minomarkt.nl/wp-login.php?loginSocial=google`, and the local
relay callback printed by `make dev-urls` on that client. No separate local client is needed.

1. Activate **Nextend Social Login and Register**.
2. Open **Settings > Nextend Social Login > Google** and enter the same OAuth client configured in the theme's Google settings.
   The theme encrypts its client secret at rest using the existing WordPress-salt cipher.
   Changing WordPress salts requires entering the secret again.
3. Verify and enable Google in Nextend. Keep automatic email matching enabled.
4. Enable the required WooCommerce account or checkout registration setting. Existing
   users of every role can sign in even when new signup is disabled.
5. Keep access-token storage disabled. Name and email storage support customer creation;
   existing customer profiles are preserved when Google is linked or used for login.

The theme renders its own Twig button component for Google login on the account page and
link/unlink controls under Account details, using Nextend's public authentication URLs without
its button HTML, inline styles or CSS overrides. The theme uses WooCommerce's customer-creation
API so new accounts receive the customer role, hooks and customer email. Existing accounts
of every role, including administrators and super administrators, can link and sign in with
Google while preserving their roles and capabilities. The same custom controls appear on
the WordPress login form and the current user's WordPress profile.

## Local development

Use **https://minomarktnl.test/account/** for login, signup and linking. Run `make up` to
start WordPress with its automatic TLS checks. Use `bun dev` for live reload, or your normal
`bun run build` for standalone assets. Customer authentication requires no frontend build.

Google rejects `.test` callback domains. The local client therefore keeps this registered URI:

`http://localhost:62390/wp-admin/admin-post.php?action=mino_google_signin_callback`

`make dev-urls` prints the current callback. Only this callback passes through localhost;
it immediately relays the OAuth response to Nextend's canonical HTTPS login endpoint.
Nextend validates its original browser session and state on the readable domain. Account,
cart, checkout, linking and errors remain on that domain. The relay destination is fixed.
Update the Google callback only after an explicit local port reset.

## Manual acceptance

- Use a new Google account and confirm a WooCommerce customer is created with its name,
  customer role and normal account email.
- Before choosing a password, confirm Account details offers the secure setup link instead
  of a current-password field. After setup, confirm ordinary password changes require it.
- Use an existing customer with a matching Google email. Confirm automatic linking and
  login, preserved profile and orders, and no duplicate customer.
- Sign out and repeat. Confirm the same saved provider identity is used.
- Add a product as a guest before login. Confirm it remains in the cart afterward.
- Start from checkout and confirm the successful login returns there.
- Link and unlink Google under Account details; password and magic-link login remain usable.
- Disable signup. New emails must be refused while existing customers can still log in.
- Confirm administrator, editor and subscriber accounts can link and sign in without changing
  their roles or capabilities. Verify super-administrator access on a multisite installation.
- Confirm new Google signups always receive the customer role, including when request fields
  attempt to select an elevated role.
- Cancel consent, alter state, replay callbacks and use another browser. Confirm safe failure.
- Test WordPress privacy export and erasure of the linked Google identity.

Local and production reuse the original shared OAuth client and store its secret encrypted
in Nextend settings. Any previously saved Google identity links are migrated through Nextend's
provider API before retiring the previous theme-owned identity store.
