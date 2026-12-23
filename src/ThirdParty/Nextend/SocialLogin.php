<?php

declare(strict_types=1);

namespace App\ThirdParty\Nextend;

use App\Core\Bootable;
use App\ThirdParty\Account\AccountHook;
use App\ThirdParty\Account\MagicLinkReturn;
use Timber\Timber;

final class SocialLogin implements Bootable
{
    public function boot(): void
    {
        add_action(AccountHook::PasswordlessLogin->value, [$this, 'renderLogin']);
        add_action(AccountHook::BeforeEditAccount->value, [$this, 'renderAccount']);
        add_action('login_form', [$this, 'renderLogin']);
        add_action('template_redirect', [$this, 'removePluginAssets']);
        remove_action('profile_personal_options', ['NextendSocialLogin', 'addLinkAndUnlinkButtons']);
        add_action('profile_personal_options', [$this, 'renderProfile']);
        add_filter('nsl_disabled_login_redirect_url', [$this, 'accountUrl']);
        add_filter('nsl_disabled_register_redirect_url', [$this, 'accountUrl']);
        add_filter('nsl_autolink_error_redirect_url', [$this, 'accountUrl']);
    }

    public function removePluginAssets(): void
    {
        if (class_exists(\NextendSocialLogin::class, false)) {
            \NextendSocialLogin::removeFrontendAssets();
        }
    }

    public function accountUrl(): string
    {
        return (string) wc_get_page_permalink('myaccount');
    }

    public function renderLogin(): void
    {
        if (is_user_logged_in()) {
            return;
        }
        $redirect = MagicLinkReturn::fromRequest()->url();
        if (did_action('login_init') > 0) {
            $requested = $_REQUEST['redirect_to'] ?? '';
            $redirect = is_string($requested) ? wp_validate_redirect(wp_unslash($requested), admin_url()) : admin_url();
        }
        $this->render(ButtonAction::Login, $redirect);
    }

    public function renderAccount(): void
    {
        $this->renderConnection((string) wc_get_account_endpoint_url('edit-account'));
    }

    public function renderProfile(\WP_User $user): void
    {
        if ($user->ID !== get_current_user_id()) {
            return;
        }
        $this->renderConnection(get_edit_profile_url($user->ID));
    }

    private function renderConnection(string $redirect): void
    {
        $provider = Provider::Google->instance();
        if (is_user_logged_in() && $provider !== null && $provider->isEnabled()) {
            $this->render($provider->isCurrentUserConnected() ? ButtonAction::Unlink : ButtonAction::Link, $redirect);
        }
    }

    private function render(ButtonAction $action, string $redirect): void
    {
        $provider = Provider::Google->instance();
        if ($provider === null || !$provider->isEnabled()) {
            return;
        }
        Timber::render('components/social-login.twig', SocialLoginContext::build($action, $provider, $redirect));
    }
}
