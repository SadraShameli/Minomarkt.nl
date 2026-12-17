<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

use App\Core\Bootable;
use App\Core\EnvironmentType;
use App\Core\StorefrontPage;

final class BrowserTags implements Bootable
{
    public function boot(): void
    {
        add_filter('googlesitekit_sign-in-with-google_tag_blocked', [$this, 'skipSignIn']);
        add_action('wp_footer', [$this, 'deferDashboardAnalytics'], 0);
        add_filter('cmplz_script_filter', [$this, 'filterTagManager']);
        if (EnvironmentType::current() !== EnvironmentType::Production || $this->containerIds() !== []) {
            add_filter('googlesitekit_analytics-4_tag_blocked', '__return_true');
            add_filter('gtm4wp_consent_mode_default_enabled', '__return_false');
            add_filter('gtm4wp_header_top_inline_js', [$this, 'consentDefaults']);
            if (EnvironmentType::current() !== EnvironmentType::Production) {
                add_filter('gtm4wp_output_container', '__return_false');
            }
        }
    }

    public function consentDefaults(string $script): string
    {
        return $script . <<<'JS'

            (function () {
                window.gtag = window.gtag || function () { window[gtm4wp_datalayer_name].push(arguments); };
                var previous = '';
                function clearStatistics() {
                    if (window._paq) window._paq.push(['requireConsent']);
                    if (typeof window.clarity === 'function') window.clarity('consentv2', {analytics_Storage: 'denied', ad_Storage: 'denied'});
                    document.cookie.split(';').forEach(function (pair) {
                        var name = pair.trim().split('=')[0];
                        if (!/^(_ga(_[A-Z0-9]+)?|_clck|_clsk|_pk_(id|ses)\.[a-z0-9.]+)$/.test(name)) return;
                        var expired = name + '=; Max-Age=0; Path=/';
                        document.cookie = expired;
                        document.cookie = expired + '; Domain=' + location.hostname;
                    });
                }
                function stored(category) {
                    var prefix = 'cmplz_' + category + '=';
                    var value = '';
                    document.cookie.split(';').forEach(function (cookie) {
                        var pair = cookie.trim();
                        if (pair.indexOf(prefix) === 0) value = pair.slice(prefix.length);
                    });
                    return value;
                }
                function sync(categories) {
                    function flag(category, untilRefused) {
                        var choice = stored(category);
                        var listed = categories ? categories.includes(category) : choice === 'allow';
                        var allowed = untilRefused ? listed || choice !== 'deny' : listed;
                        return allowed ? 'granted' : 'denied';
                    }
                    var analytics = flag('statistics', true);
                    var ads = flag('marketing', false);
                    var preferences = flag('preferences', false);
                    var key = analytics + ads + preferences;
                    if (analytics === 'denied' && (previous.indexOf('granted') === 0 || stored('statistics') === 'deny')) clearStatistics();
                    if (key === previous) return;
                    window.gtag('consent', previous ? 'update' : 'default', {
                        analytics_storage: analytics,
                        ad_storage: ads,
                        ad_user_data: ads,
                        ad_personalization: ads,
                        personalization_storage: preferences,
                        functionality_storage: 'granted',
                        security_storage: 'granted'
                    });
                    previous = key;
                }
                sync();
                document.addEventListener('cmplz_before_categories_consent', function (event) {
                    sync(Object.values(event.detail.categories));
                });
                document.addEventListener('cmplz_status_change', function () {
                    queueMicrotask(function () { sync(); });
                });
                document.addEventListener('cmplz_revoke', function () { sync(); });
            })();
            JS;
    }

    public function filterTagManager(string $script): string
    {
        if (!doing_action('cmplz_tagmanager_script') || !function_exists('cmplz_get_option')
            || cmplz_get_option('compile_statistics') !== 'google-tag-manager') {
            return $script;
        }

        $id = cmplz_get_option('gtm_code');
        if (EnvironmentType::current() !== EnvironmentType::Production || in_array($id, $this->containerIds(), true)) {
            return '';
        }

        return $script;
    }

    /** @return list<string> */
    private function containerIds(): array
    {
        $options = $GLOBALS['gtm4wp_options'] ?? [];
        if (!defined('GTM4WP_OPTION_GTM_CONTAINERS') || !defined('GTM4WP_OPTION_GTM_PLACEMENT')
            || !defined('GTM4WP_PLACEMENT_OFF') || (int) ($options[GTM4WP_OPTION_GTM_PLACEMENT] ?? 0) === GTM4WP_PLACEMENT_OFF) {
            return [];
        }

        return array_values(array_filter(array_column($options[GTM4WP_OPTION_GTM_CONTAINERS] ?? [], 'id'), 'is_string'));
    }

    public function deferDashboardAnalytics(): void
    {
        if (!class_exists(\WPMUDEV_Dashboard::class) || \WPMUDEV_Dashboard::$site === null) {
            return;
        }

        $site = \WPMUDEV_Dashboard::$site;
        if (!remove_action('wp_footer', [$site, 'analytics_tracking_code']) || EnvironmentType::current() !== EnvironmentType::Production) {
            return;
        }

        ob_start();
        try {
            $site->analytics_tracking_code();
            $html = new \WP_HTML_Tag_Processor((string) ob_get_contents());
        } finally {
            ob_end_clean();
        }

        while ($html->next_tag(['tag_name' => 'SCRIPT'])) {
            $html->set_attribute('type', 'text/plain');
            $html->set_attribute('data-category', 'statistics');
        }

        echo $html->get_updated_html();
    }

    public function skipSignIn(bool $blocked): bool
    {
        if ($blocked || is_admin() || is_login() || did_action('wp') === 0) {
            return $blocked;
        }

        $settings = get_option('googlesitekit_sign-in-with-google_settings', []);
        $commentsLogin = is_array($settings) && !empty($settings['showNextToCommentsEnabled'])
            && get_option('users_can_register') && is_singular() && comments_open();

        return !$commentsLogin && !StorefrontPage::Account->isPresent() && !StorefrontPage::Checkout->isPresent()
            && !has_block('google-site-kit/sign-in-with-google')
            && !has_shortcode(get_post()->post_content ?? '', 'site_kit_sign_in_with_google');
    }
}
