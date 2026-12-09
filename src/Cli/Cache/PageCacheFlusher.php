<?php

declare(strict_types=1);

namespace App\Cli\Cache;

final class PageCacheFlusher extends AbstractCacheFlusher
{
    public function flush(): array
    {
        $cleared = [];

        if ($this->flushWpRocket()) {
            $cleared[] = 'WP Rocket';
        }
        if ($this->callFunction('w3tc_flush_all')) {
            $cleared[] = 'W3 Total Cache';
        }
        if ($this->callFunction('wp_cache_clear_cache')) {
            $cleared[] = 'WP Super Cache';
        }
        if ($this->callFunction('wpfc_clear_all_cache', true)) {
            $cleared[] = 'WP Fastest Cache';
        }
        if ($this->callStatic('Cache_Enabler', 'clear_complete_cache')) {
            $cleared[] = 'Cache Enabler';
        }
        if ($this->callStatic('comet_cache', 'wipe')) {
            $cleared[] = 'Comet Cache';
        }
        if ($this->callFunction('wpo_cache_flush')) {
            $cleared[] = 'WP-Optimize';
        }

        return $cleared;
    }

    private function flushWpRocket(): bool
    {
        if (!function_exists('rocket_clean_domain')) {
            return false;
        }

        foreach (['truncate_used_css', 'rocket_clean_minify', 'rocket_clean_cache_busting', 'rocket_clean_domain'] as $function) {
            $this->callFunction($function);
        }

        $cssKey = $this->callFunctionResult('create_rocket_uniqid');
        $jsKey = $this->callFunctionResult('create_rocket_uniqid');
        if ($cssKey !== null) {
            $this->callFunction('update_rocket_option', 'minify_css_key', $cssKey);
        }
        if ($jsKey !== null) {
            $this->callFunction('update_rocket_option', 'minify_js_key', $jsKey);
        }

        return true;
    }
}
