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
        add_filter('cmplz_known_script_tags', [$this, 'deferDashboardAnalytics']);
        add_filter('cmplz_script_filter', [$this, 'filterTagManager']);
        if (EnvironmentType::current() !== EnvironmentType::Production || $this->containerIds() !== []) {
            add_filter('googlesitekit_analytics-4_tag_blocked', '__return_true');
            add_filter('gtm4wp_consent_mode_default_enabled', '__return_true');
            if (EnvironmentType::current() !== EnvironmentType::Production) {
                add_filter('gtm4wp_output_container', '__return_false');
            }
        }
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

    /**
     * @param array<array-key, mixed> $tags
     * @return array<array-key, mixed>
     */
    public function deferDashboardAnalytics(array $tags): array
    {
        $tags[] = [
            'name' => 'matomo',
            'category' => 'statistics',
            'urls' => ['analytics.wpmucdn.com/matomo.js'],
        ];

        return $tags;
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
