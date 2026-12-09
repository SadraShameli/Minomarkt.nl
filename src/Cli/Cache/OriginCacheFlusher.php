<?php

declare(strict_types=1);

namespace App\Cli\Cache;

use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;

final class OriginCacheFlusher extends AbstractCacheFlusher
{
    public function flush(): array
    {
        $cleared = [];

        foreach (CacheGroup::cases() as $group) {
            Cache::flushGroup($group);
        }
        $cleared[] = 'Theme cache (transients)';

        $this->flushObjectCache();
        $cleared[] = 'WordPress object cache + transients';

        if ($this->callFunction('opcache_reset')) {
            $cleared[] = 'PHP OPcache';
        }

        if ($this->callStatic('autoptimizeCache', 'clearall')) {
            $cleared[] = 'Autoptimize';
        }

        return $cleared;
    }

    private function flushObjectCache(): void
    {
        if (!$this->usingExternalObjectCache()) {
            $this->purgeTransientRows();
        }

        wp_cache_flush();
    }

    private function usingExternalObjectCache(): bool
    {
        return function_exists('wp_using_ext_object_cache') && wp_using_ext_object_cache();
    }

    private function purgeTransientRows(): void
    {
        global $wpdb;

        $wpdb->query($wpdb->prepare(
            "DELETE FROM {$wpdb->options} WHERE option_name LIKE %s OR option_name LIKE %s OR option_name LIKE %s OR option_name LIKE %s",
            $wpdb->esc_like('_transient_') . '%',
            $wpdb->esc_like('_transient_timeout_') . '%',
            $wpdb->esc_like('_site_transient_') . '%',
            $wpdb->esc_like('_site_transient_timeout_') . '%',
        ));

        if (is_multisite()) {
            $wpdb->query($wpdb->prepare(
                "DELETE FROM {$wpdb->sitemeta} WHERE meta_key LIKE %s OR meta_key LIKE %s",
                $wpdb->esc_like('_site_transient_') . '%',
                $wpdb->esc_like('_site_transient_timeout_') . '%',
            ));
        }
    }
}
