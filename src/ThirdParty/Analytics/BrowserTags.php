<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

use App\Consent\ConsentKind;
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
            add_filter('woocommerce_gla_gtag_consent', '__return_empty_string');
        }
    }

    public function consentDefaults(string $script): string
    {
        return $script . TagGate::script();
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
