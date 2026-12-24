<?php

declare(strict_types=1);

namespace App\Forms;

use App\Core\Bootable;
use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;
use App\Core\Cache\CacheStore;
use App\Core\Http\ClientAddress;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;

final class FormStart implements Bootable
{
    private const string ACTION = 'mino_form_start';

    private const string WITHOUT_SCRIPTS = 'stil';

    public function boot(): void
    {
        add_action('wp_ajax_' . self::ACTION, [$this, 'handle']);
        add_action('wp_ajax_nopriv_' . self::ACTION, [$this, 'handle']);
    }

    public static function url(): string
    {
        return add_query_arg(['action' => self::ACTION, self::WITHOUT_SCRIPTS => '1'], admin_url('admin-ajax.php'));
    }

    public static function isPlausible(): bool
    {
        $startedAt = self::store()->get(self::visitor());

        return is_numeric($startedAt) && time() - (int) $startedAt >= FormMoment::FASTEST_SECONDS;
    }

    public function handle(): void
    {
        nocache_headers();
        if (FixedWindowLimiter::tooManyRequests(RateLimitScope::FormStart, ClientAddress::forRateLimiting())) {
            wp_send_json(['ok' => false], 429);
        }
        if (!isset($_GET[self::WITHOUT_SCRIPTS])) {
            wp_send_json(['ok' => true, 'stamp' => FormMoment::stamp()]);
        }

        self::store()->add(self::visitor(), time());
        status_header(204);
        exit;
    }

    private static function store(): CacheStore
    {
        return Cache::for(CacheGroup::FormStart, DAY_IN_SECONDS);
    }

    private static function visitor(): string
    {
        return wp_hash(ClientAddress::forRateLimiting());
    }
}
