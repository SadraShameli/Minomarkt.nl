# Application composition

`Kernel::boot()` boots the ordered module registry. Dependency construction stays inside
`src/Core/Composition/`, with no provider-specific wiring in Kernel.

`ApplicationModules` defines the boot order: registered services, account sections, REST
controllers, admin/chat composition, then CLI commands. Constructors of modules do not register
hooks, so preparing the registry does not change the existing initialization order.

| Owner | Responsibility |
| --- | --- |
| `ServiceList`, `ServicesComposition` and `ServicesModule` | List, construct and boot services, with shared request dependencies owned by the composition root |
| `AccountModule` | Register account sections and construct the account controller |
| `RestModule` | Boot the existing REST controllers |
| `AdminServices` | Construct shared admin/reporting dependencies once |
| `AdminScreens` | Assemble the screen registry |
| `AdminActions` | Assemble the action registry |
| `ChatPlatforms` | Assemble presenters, transports, notifications and webhook routing |
| `AdminModule` and `AdminRuntime` | Connect the admin graph and expose the same typed instances to CLI composition |
| `CliModule` | Register commands and their schedules |
| `GoogleComposition` | Build Google clients with the shared connection and each client's required scopes |

All application modules extend `Module` and are registered through `ModuleRegistry`. Registries
contain the actual instances that are booted, rather than a second list used only for validation.
A production-runtime comparison verified the same 334 application hook registrations, 31 CLI
commands, 13 REST handler registrations, 51 query variables and nine scheduled tasks before and
after this extraction. No commands that send messages or modify orders were invoked by that
comparison.

`src/ThirdParty/Google/` owns the Google integration family. Its `OAuth/`, `Http/` and `Payload/`
packages are shared. `BusinessProfile/` owns the food-menu client, payloads, catalog mapping and
synchronizer. There are no compatibility aliases for the old Business Profile namespace.

## Customer Google login

The owner connection manages the company's profile. Customer login/signup uses the same OAuth
web client, requesting only `openid`, `email` and `profile`. Customer consent never uses the owner's
Business Profile refresh token. Customer tokens are not persisted.

Nextend Free owns customer OAuth, verified provider identity, account linking and authentication.
The theme's `CustomerAccounts` adapter creates WooCommerce customers under a verified registration
scope. `ServiceList` supplies that same scope to ordinary registration validation, so Google signup
can bypass password confirmation without weakening password-based signup.

`SocialLogin` only places controls. `SocialLoginContext`, `ButtonAction` and `ButtonPlacement`
produce the typed presentation state; Twig renders it without deriving account behavior.
`SocialLoginNotices` translates Nextend's redirect messages into the shared toast queue. The
composition root supplies one request-scoped queue to that adapter and `ExtendTwig`; queued
messages remain inert templates until the existing toast component consumes them.

The Nextend privacy adapter implements the customer privacy contract and is injected with the
other privacy sources. Customer-domain classes do not depend on the Nextend integration.

See [local Google login setup](google-customer-login.md) for configuration and manual checks.
