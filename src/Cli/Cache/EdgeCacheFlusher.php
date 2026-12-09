<?php

declare(strict_types=1);

namespace App\Cli\Cache;

final class EdgeCacheFlusher extends AbstractCacheFlusher
{
    public function flush(): array
    {
        $cleared = [];

        if (defined('LSCWP_V')) {
            do_action('litespeed_purge_all');
            $cleared[] = 'LiteSpeed Cache';
        }
        if ($this->callFunction('sg_cachepress_purge_cache')) {
            $cleared[] = 'SiteGround Speed Optimizer';
        }
        if (has_action('breeze_clear_all_cache') !== false) {
            do_action('breeze_clear_all_cache');
            $cleared[] = 'Cloudways Breeze';
        }
        if (defined('NGINX_HELPER_BASENAME') || has_action('rt_nginx_helper_purge_all') !== false) {
            do_action('rt_nginx_helper_purge_all');
            $cleared[] = 'Nginx Helper';
        }
        if ($this->callFunction('pantheon_wp_clear_edge_all')) {
            $cleared[] = 'Pantheon Advanced Page Cache';
        }
        if ($this->flushKinsta()) {
            $cleared[] = 'Kinsta';
        }
        if ($this->flushWpEngine()) {
            $cleared[] = 'WP Engine';
        }

        return $cleared;
    }

    private function flushKinsta(): bool
    {
        if (!defined('KINSTAMU_VERSION')) {
            return false;
        }

        wp_remote_get('https://localhost/kinsta-clear-cache-all', [
            'sslverify' => false,
            'timeout' => 5,
        ]);

        return true;
    }

    private function flushWpEngine(): bool
    {
        if (!class_exists('WpeCommon')) {
            return false;
        }

        $acted = false;
        foreach (['purge_memcached', 'clear_maxcdn_cache', 'purge_varnish_cache'] as $method) {
            if ($this->callStatic('WpeCommon', $method)) {
                $acted = true;
            }
        }

        return $acted;
    }
}
