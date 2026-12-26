<?php

declare(strict_types=1);

final class MinomarktStagingGuard
{
    private const string ENVIRONMENT = 'staging';

    public function boot(): void
    {
        if (wp_get_environment_type() !== self::ENVIRONMENT) {
            return;
        }

        add_filter('pre_wp_mail', [$this, 'blockMail'], PHP_INT_MAX, 0);
        add_filter('woocommerce_available_payment_gateways', [$this, 'disablePayments'], PHP_INT_MAX, 0);
        add_filter('pre_option_blog_public', [$this, 'disableIndexing'], PHP_INT_MAX, 0);
        add_filter('pre_option_options_sentry_php_dsn', [$this, 'disableIntegration'], PHP_INT_MAX, 0);
        add_filter('pre_option_options_sentry_browser_dsn', [$this, 'disableIntegration'], PHP_INT_MAX, 0);
    }

    public function blockMail(): false
    {
        error_log('Minomarkt staging: outbound email blocked.');

        return false;
    }

    /**
     * @return array<string, WC_Payment_Gateway>
     */
    public function disablePayments(): array
    {
        return [];
    }

    public function disableIndexing(): string
    {
        return '0';
    }

    public function disableIntegration(): string
    {
        return '';
    }
}

(new MinomarktStagingGuard())->boot();
