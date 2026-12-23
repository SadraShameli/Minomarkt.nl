<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Core\Bootable;
use App\ThirdParty\Account\Sections\AccountEditSection;

final class ChangePasswordAddress implements Bootable
{
    private const string PATH = '/.well-known/change-password';

    public function boot(): void
    {
        add_action('template_redirect', [$this, 'redirect'], 0);
    }

    public function redirect(): void
    {
        $path = wp_parse_url((string) ($_SERVER['REQUEST_URI'] ?? ''), PHP_URL_PATH);
        if (!is_string($path) || untrailingslashit($path) !== self::PATH) {
            return;
        }

        wp_safe_redirect(trailingslashit((string) wc_get_page_permalink('myaccount')) . AccountEditSection::SLUG . '/');
        exit;
    }
}
