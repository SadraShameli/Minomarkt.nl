<?php

declare(strict_types=1);

namespace App\Profiling;

enum RequestKind: string
{
    case Page = 'page';

    case Admin = 'admin';

    case Ajax = 'ajax';

    case ShopAjax = 'wc-ajax';

    case Rest = 'rest';

    case Login = 'login';

    case Cron = 'cron';

    case Cli = 'cli';

    public static function detect(): self
    {
        return match (true) {
            defined('WP_CLI') && \WP_CLI => self::Cli,
            wp_doing_cron() => self::Cron,
            wp_doing_ajax() => self::Ajax,
            isset($_GET['wc-ajax']) => self::ShopAjax,
            self::isRest() => self::Rest,
            is_admin() => self::Admin,
            self::script() === 'wp-login.php' => self::Login,
            default => self::Page,
        };
    }

    public static function script(): string
    {
        $file = $_SERVER['SCRIPT_FILENAME'] ?? '';

        return is_string($file) ? basename($file) : '';
    }

    public function label(): string
    {
        return match ($this) {
            self::Page => __('Pagina’s', 'minomarkt'),
            self::Admin => __('Beheer (wp-admin)', 'minomarkt'),
            self::Ajax => __('Aanvragen via admin-ajax', 'minomarkt'),
            self::ShopAjax => __('Aanvragen van de winkelwagen (wc-ajax)', 'minomarkt'),
            self::Rest => __('REST API', 'minomarkt'),
            self::Login => __('Inlogpagina van WordPress', 'minomarkt'),
            self::Cron => __('Geplande taken (cron)', 'minomarkt'),
            self::Cli => __('Opdrachten in de terminal (WP-CLI)', 'minomarkt'),
        };
    }

    private static function isRest(): bool
    {
        $address = $_SERVER['REQUEST_URI'] ?? '';

        return isset($_GET['rest_route']) || (is_string($address) && str_contains($address, '/' . rest_get_url_prefix() . '/'));
    }
}
