<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Core\Bootable;
use App\Core\Feedback\FormReply;
use App\Core\RateLimit\RateLimitScope;
use App\Helpers\Toast;

final class PasswordLink implements Bootable
{
    public const string ACTION = 'mino_password_link';

    public function boot(): void
    {
        add_action('template_redirect', [$this, 'handle'], 5);
    }

    public function handle(): void
    {
        if (!AccountFormGuard::isPosted(self::ACTION) || !AccountFormGuard::admits(self::ACTION, MagicLinkReturn::Details)) {
            return;
        }

        $toast = $this->send(wp_get_current_user());
        if (FormReply::isAwaited()) {
            FormReply::sent('', '', $toast)->send();
        }
        AccountFlashNotice::keep(get_current_user_id(), $toast);
        wp_safe_redirect(MagicLinkReturn::Details->url(), 303);
        exit;
    }

    private function send(\WP_User $user): Toast
    {
        $sentAt = (int) get_user_meta($user->ID, \WC_Form_Handler::SET_PASSWORD_RESEND_META, true);
        if ($sentAt > 0 && time() - $sentAt < \WC_Form_Handler::SET_PASSWORD_RESEND_RATE_LIMIT_SECONDS) {
            return Toast::info(__('We hebben je net al een link gestuurd. Wacht even voordat je een nieuwe aanvraagt.', 'minomarkt'));
        }

        if (AccountMailBudget::isPasswordMailSpent($user)) {
            return Toast::error(RateLimitScope::AccountMailTotal->message());
        }

        $key = get_password_reset_key($user);
        if ($key instanceof \WP_Error) {
            return Toast::error(__('De link kon niet worden verstuurd. Probeer het opnieuw.', 'minomarkt'));
        }

        update_user_meta($user->ID, \WC_Form_Handler::SET_PASSWORD_RESEND_META, (string) time());
        WC()->mailer();
        do_action('woocommerce_reset_password_notification', $user->user_login, $key);

        return Toast::success(__('We hebben je een e-mail gestuurd met een link om je wachtwoord te kiezen.', 'minomarkt'));
    }
}
