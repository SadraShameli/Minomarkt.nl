<?php

declare(strict_types=1);

namespace App\Development;

use App\Core\EnvironmentType;
use WP_CLI;

final class DevelopmentUrlMigration
{
    public function run(): void
    {
        if (EnvironmentType::current() !== EnvironmentType::Development) {
            WP_CLI::error('URL migration is only available in local development.');
        }
        global $wpdb;

        $storedHome = $wpdb->get_var($wpdb->prepare("SELECT option_value FROM {$wpdb->options} WHERE option_name = %s", 'home'));
        if (!is_string($storedHome) || filter_var($storedHome, FILTER_VALIDATE_URL) === false) {
            WP_CLI::error('The stored WordPress home URL is invalid.');
        }
        $localHome = home_url();
        if (!in_array(parse_url($localHome, PHP_URL_HOST), ['localhost', DevelopmentSite::HOST], true)) {
            WP_CLI::error('The configured WordPress home URL must use a local development host.');
        }
        if ($storedHome === $localHome) {
            WP_CLI::success('The database already uses the configured local URL.');

            return;
        }
        WP_CLI::runcommand('search-replace ' . escapeshellarg(rtrim($storedHome, '/')) . ' ' . escapeshellarg($localHome) . ' --all-tables --skip-columns=guid --report-changed-only');
        WP_CLI::runcommand('cache flush');
        WP_CLI::runcommand('rewrite flush');
    }
}
