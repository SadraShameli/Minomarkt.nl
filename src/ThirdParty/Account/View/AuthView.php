<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

use App\ThirdParty\Account\MagicLinkReturn;

enum AuthView: string
{
    case Login = 'inloggen';
    case Register = 'aanmaken';

    public const string REQUEST_FIELD = 'formulier';

    public static function fromRequest(): self
    {
        if (isset($_POST['register'])) {
            return self::Register;
        }
        if (isset($_POST['login'])) {
            return self::Login;
        }

        $raw = $_GET[self::REQUEST_FIELD] ?? '';

        return self::tryFrom(is_string($raw) ? sanitize_key(wp_unslash($raw)) : '') ?? self::Login;
    }

    public function label(): string
    {
        return match ($this) {
            self::Login => __('Inloggen', 'minomarkt'),
            self::Register => __('Account aanmaken', 'minomarkt'),
        };
    }

    public function url(MagicLinkReturn $return): string
    {
        return $this === self::Login ? $return->accountUrl() : add_query_arg(self::REQUEST_FIELD, $this->value, $return->accountUrl());
    }
}
