<?php

declare(strict_types=1);

namespace App\ThirdParty\Nextend;

enum ButtonAction: string
{
    case Login = 'login';
    case Link = 'link';
    case Unlink = 'unlink';

    public function connection(): bool
    {
        return $this !== self::Login;
    }

    public function title(): string
    {
        return match ($this) {
            self::Login => $this->label(),
            self::Link => __('Koppelen', 'minomarkt'),
            self::Unlink => __('Ontkoppelen', 'minomarkt'),
        };
    }

    public function status(): string
    {
        return match ($this) {
            self::Login => '',
            self::Link => __('Nog niet gekoppeld aan je account.', 'minomarkt'),
            self::Unlink => __('Gekoppeld aan je account.', 'minomarkt'),
        };
    }

    public function label(): string
    {
        return match ($this) {
            self::Login => __('Doorgaan met Google', 'minomarkt'),
            self::Link => __('Google-account koppelen', 'minomarkt'),
            self::Unlink => __('Google-account ontkoppelen', 'minomarkt'),
        };
    }

    public function url(\NextendSocialProvider $provider, string $redirect): string
    {
        $url = $provider->getLoginUrl();
        if ($this !== self::Login) {
            $url = add_query_arg(RequestParameter::Action->value, $this->value, $url);
        }
        if ($this === self::Unlink) {
            $url = wp_nonce_url($url, 'nsl_unlink_provider');
        }

        return add_query_arg(RequestParameter::Redirect->value, rawurlencode($redirect), $url);
    }
}
