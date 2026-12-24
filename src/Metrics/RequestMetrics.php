<?php

declare(strict_types=1);

namespace App\Metrics;

use App\Core\Bootable;
use App\Profiling\AddressLabel;
use App\Profiling\RequestKind;
use App\Profiling\ResponseFinisher;
use App\Profiling\RestRoute;

final class RequestMetrics implements Bootable
{
    private const string SWITCH = 'MINO_METRICS';

    private const string INTERNAL_REQUEST = 'MINO_METRICS_REQUEST';

    private const string LOG_FORMAT = '[Mino Metrics] %s';

    public function __construct(
        private readonly MetricsCounters $counters = new MetricsCounters(),
        private readonly RestRoute $route = new RestRoute(),
    ) {
    }

    public function boot(): void
    {
        if (!extension_loaded('redis') || !filter_var(getenv(self::SWITCH), FILTER_VALIDATE_BOOLEAN) || (defined('WP_CLI') && \WP_CLI)) {
            return;
        }

        if (($_SERVER[self::INTERNAL_REQUEST] ?? '') === '1') {
            add_action('wp_loaded', [$this, 'show']);

            return;
        }

        $this->route->watch();
        register_shutdown_function(fn () => register_shutdown_function($this->record(...)));
    }

    public function show(): never
    {
        nocache_headers();
        header('Content-Type: text/plain; version=0.0.4; charset=utf-8');
        echo (new MetricsPage($this->counters))->render();
        exit;
    }

    private function record(): void
    {
        $startedAt = $_SERVER['REQUEST_TIME_FLOAT'] ?? null;
        if (!is_float($startedAt)) {
            return;
        }

        $seconds = microtime(true) - $startedAt;
        try {
            $address = (new AddressLabel($this->route))->of(RequestKind::detect());
            ResponseFinisher::finish();
            $this->counters->record($address, $seconds, (int) http_response_code());
        } catch (\Throwable $error) {
            error_log(sprintf(self::LOG_FORMAT, $error->getMessage()));
        }
    }
}
