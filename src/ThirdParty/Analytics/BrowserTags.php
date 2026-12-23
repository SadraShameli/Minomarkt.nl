<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

use App\Consent\ConsentChoice;
use App\Consent\ConsentKind;
use App\Consent\ConsentService;
use App\Core\Bootable;
use App\Core\StorefrontPage;

final class BrowserTags implements Bootable
{
    private const array BLOCKED_ELSEWHERE = [
        'googlesitekit_ads_tag_blocked',
        'googlesitekit_adsense_tag_blocked',
        'googlesitekit_analytics-4_tag_blocked',
        'googlesitekit_tagmanager_tag_blocked',
    ];

    public function boot(): void
    {
        add_filter('googlesitekit_sign-in-with-google_tag_blocked', [$this, 'skipSignIn']);
        add_action('wp_footer', [$this, 'deferDashboardAnalytics'], 0);
        if (!Measuring::isOn()) {
            foreach (self::BLOCKED_ELSEWHERE as $filter) {
                add_filter($filter, '__return_true');
            }
            add_filter('gtm4wp_output_container', '__return_false');
        } elseif ($this->containerIds() !== []) {
            add_filter('googlesitekit_analytics-4_tag_blocked', '__return_true');
            add_filter('gtm4wp_consent_mode_default_enabled', '__return_false');
            add_filter('gtm4wp_header_top_inline_js', [$this, 'consentDefaults']);
        }
    }

    public function consentDefaults(string $script): string
    {
        $settings = wp_json_encode([
            'cookie' => ConsentChoice::COOKIE,
            'version' => (string) ConsentChoice::VERSION,
            'separator' => ConsentChoice::SEPARATOR,
            'statisticsCookies' => ConsentService::cookieNames(ConsentKind::Statistics),
        ], JSON_THROW_ON_ERROR | JSON_HEX_TAG);

        return $script . <<<JS

            (function (settings) {
                window.gtag = window.gtag || function () { window[gtm4wp_datalayer_name].push(arguments); };
                var previous = '';
                function cookies() {
                    return document.cookie.split(';').map(function (cookie) { return cookie.trim(); });
                }
                function isStatistics(name) {
                    return settings.statisticsCookies.some(function (known) {
                        return known.slice(-1) === '*' ? name.indexOf(known.slice(0, -1)) === 0 : name === known;
                    });
                }
                function clearStatistics() {
                    if (window._paq) window._paq.push(['requireConsent']);
                    if (typeof window.clarity === 'function') window.clarity('consentv2', {analytics_Storage: 'denied', ad_Storage: 'denied'});
                    cookies().forEach(function (cookie) {
                        var name = cookie.split('=')[0];
                        if (!isStatistics(name)) return;
                        var expired = name + '=; Max-Age=0; Path=/';
                        document.cookie = expired;
                        document.cookie = expired + '; Domain=' + location.hostname;
                    });
                }
                function allowedKinds() {
                    var prefix = settings.cookie + '=';
                    var saved = cookies().find(function (cookie) { return cookie.indexOf(prefix) === 0; });
                    var parts = saved ? saved.slice(prefix.length).split(settings.separator) : [];
                    return parts.shift() === settings.version ? parts : null;
                }
                function sync() {
                    var allowed = allowedKinds();
                    var analytics = !allowed || allowed.includes('statistics') ? 'granted' : 'denied';
                    var ads = allowed && allowed.includes('marketing') ? 'granted' : 'denied';
                    var key = analytics + ads;
                    if (analytics === 'denied') clearStatistics();
                    if (key === previous) return;
                    window.gtag('consent', previous ? 'update' : 'default', {
                        analytics_storage: analytics,
                        ad_storage: ads,
                        ad_user_data: ads,
                        ad_personalization: ads,
                        personalization_storage: ads,
                        functionality_storage: 'granted',
                        security_storage: 'granted'
                    });
                    previous = key;
                }
                sync();
                document.addEventListener('mino:consent:saved', sync);
            })({$settings});
            JS;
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
        if (!remove_action('wp_footer', [$site, 'analytics_tracking_code']) || !Measuring::isOn()) {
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
            $html->set_attribute('data-mino-consent-needs', ConsentKind::Statistics->value);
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
