<?php

declare(strict_types=1);

final readonly class MinomarktStagingOutsideWorld
{
    private const string PAYMENTS = 'api.mollie.com';

    private const string TEST_KEY = 'Bearer test_';

    private const string CACHE_LICENSE = 'objectcache.pro';

    /**
     * @param array<string, mixed> $request
     */
    public static function allows(array $request, string $url): bool
    {
        return match (parse_url($url, PHP_URL_HOST)) {
            self::PAYMENTS => self::hasTestKey($request),
            self::CACHE_LICENSE, parse_url(home_url(), PHP_URL_HOST) => true,
            default => false,
        };
    }

    /**
     * @param array<string, mixed> $request
     */
    private static function hasTestKey(array $request): bool
    {
        $headers = is_array($request['headers'] ?? null) ? array_change_key_case($request['headers']) : [];
        $key = $headers['authorization'] ?? null;

        return is_string($key) && str_starts_with($key, self::TEST_KEY);
    }
}

final class MinomarktStagingGuard
{
    private const string ENVIRONMENT = 'staging';

    private const string MOLLIE_OPTION = 'pre_option_mollie-payments-for-woocommerce_';

    private const array MOLLIE_METHODS = ['ideal', 'creditcard'];

    private const array EMPTY_OPTIONS = [
        'mollie-payments-for-woocommerce_live_api_key',
        'options_sentry_php_dsn',
        'options_sentry_browser_dsn',
    ];

    private const array CONNECTED_PLUGINS = [
        'duracelltomi-google-tag-manager',
        'google-listings-and-ads',
        'google-site-kit',
        'hostinger',
        'litespeed-cache',
        'nextend-facebook-connect',
        'wp-mail-smtp',
        'wp-sentry-integration',
        'wpmudev-updates',
    ];

    public function boot(): void
    {
        if (wp_get_environment_type() !== self::ENVIRONMENT) {
            return;
        }

        add_filter('option_active_plugins', [$this, 'withoutConnectedPlugins'], PHP_INT_MAX);
        add_filter('pre_wp_mail', [$this, 'blockMail'], PHP_INT_MAX, 0);
        add_filter('pre_http_request', [$this, 'blockRequest'], PHP_INT_MAX, 3);
        add_filter('action_scheduler_allow_async_request_runner', '__return_false', PHP_INT_MAX);
        add_filter('pre_option_blog_public', [$this, 'disableIndexing'], PHP_INT_MAX, 0);
        add_filter(self::MOLLIE_OPTION . 'test_mode_enabled', [$this, 'enable'], PHP_INT_MAX, 0);

        foreach (self::EMPTY_OPTIONS as $option) {
            add_filter('pre_option_' . $option, [$this, 'emptyOption'], PHP_INT_MAX, 0);
        }

        foreach (self::MOLLIE_METHODS as $method) {
            add_filter('woocommerce_mollie_wc_gateway_' . $method . '_args', [$this, 'withoutWebhook'], PHP_INT_MAX);
        }
    }

    /**
     * @param list<string> $plugins
     * @return list<string>
     */
    public function withoutConnectedPlugins(array $plugins): array
    {
        return array_values(array_filter(
            $plugins,
            static fn (string $plugin): bool => !in_array(dirname($plugin), self::CONNECTED_PLUGINS, true),
        ));
    }

    public function blockMail(): true
    {
        error_log('Minomarkt staging: outbound email blocked.');

        return true;
    }

    /**
     * @param array<string, mixed> $request
     */
    public function blockRequest(mixed $answer, array $request, string $url): mixed
    {
        if (MinomarktStagingOutsideWorld::allows($request, $url)) {
            return $answer;
        }

        error_log('Minomarkt staging: request blocked to ' . parse_url($url, PHP_URL_HOST));

        return new WP_Error('minomarkt_staging_blocked', 'The test site does not contact this service.');
    }

    public function disableIndexing(): string
    {
        return '0';
    }

    public function enable(): string
    {
        return 'yes';
    }

    public function emptyOption(): string
    {
        return '';
    }

    /**
     * @param array<string, mixed> $payment
     * @return array<string, mixed>
     */
    public function withoutWebhook(array $payment): array
    {
        unset($payment['webhookUrl']);
        if (is_array($payment['payment'] ?? null)) {
            unset($payment['payment']['webhookUrl']);
        }

        return $payment;
    }
}

(new MinomarktStagingGuard())->boot();
