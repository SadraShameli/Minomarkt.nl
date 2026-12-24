<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Core\Feedback\FormReply;
use App\Helpers\Toast;

final class AccountFormGuard
{
    public const string NONCE = '_wpnonce';

    private const string OWNER = 'mino_form_owner';

    public static function fields(string $action, string $nonceName = self::NONCE): string
    {
        return sprintf(
            '<input type="hidden" name="action" value="%s"><input type="hidden" name="%s" value="%s"><input type="hidden" name="%s" value="%s">',
            esc_attr($action),
            esc_attr($nonceName),
            esc_attr(wp_create_nonce($action)),
            self::OWNER,
            esc_attr(self::owner()),
        );
    }

    public static function owner(): string
    {
        return wp_hash(self::OWNER . '|' . get_current_user_id());
    }

    public static function isPosted(string $action): bool
    {
        return is_account_page() && ($_POST['action'] ?? null) === $action;
    }

    public static function admits(string $action, MagicLinkReturn $return, string $nonceName = self::NONCE): bool
    {
        if (!is_user_logged_in()) {
            self::sendElsewhere($return->signedOutUrl());
        }

        $owner = self::posted(self::OWNER);
        if ($owner !== '' && !hash_equals(self::owner(), $owner)) {
            AccountFlashNotice::keep(get_current_user_id(), Toast::error(__('Je bent intussen met een ander account ingelogd. Er is niets opgeslagen.', 'minomarkt')));
            self::sendElsewhere($return->url());
        }

        return self::isFresh($action, $nonceName);
    }

    public static function isFresh(string $action, string $nonceName = self::NONCE): bool
    {
        if (wp_verify_nonce(self::posted($nonceName), $action) !== false) {
            return true;
        }
        if (FormReply::isAwaited()) {
            FormReply::expired([$nonceName => wp_create_nonce($action)])->send();
        }
        wc_add_notice(FormReply::expiredMessage(), 'error');

        return false;
    }

    public static function sendElsewhere(string $url): never
    {
        if (FormReply::isAwaited()) {
            FormReply::elsewhere($url)->send();
        }
        wp_safe_redirect($url, 303);
        exit;
    }

    private static function posted(string $name): string
    {
        $value = $_POST[$name] ?? '';

        return is_string($value) ? sanitize_text_field(wp_unslash($value)) : '';
    }
}
