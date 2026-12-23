<?php

declare(strict_types=1);

namespace App\Profiling;

final readonly class RequestProfiler
{
    private const string LOG_FORMAT = '[Mino Profiler] Switched off: %s';

    private const string OWN_COMMANDS = 'cli /mino profile';

    private function __construct(
        private ProfileSession $session,
        private RequestKind $kind,
        private EngineKey $key,
        private ProfileEngine $engine,
        private AddressLabel $label,
        private int $startedAt,
        private int $cpuAtStart,
        private int $bootMicros,
    ) {
    }

    public static function begin(string $stored): void
    {
        $session = ProfileSession::fromJson($stored);
        if ($session === null || !$session->isOpen(time())) {
            (new SessionStore())->clear();

            return;
        }

        $kind = RequestKind::detect();
        $key = EngineKey::available();
        if ($key === null || self::hasOtherTool() || !$session->selects($kind)) {
            return;
        }

        $route = new RestRoute();
        $route->watch();
        $requestedAt = $_SERVER['REQUEST_TIME_FLOAT'] ?? null;
        $profiler = new self(
            $session,
            $kind,
            $key,
            $key->engine($session),
            new AddressLabel($route),
            hrtime(true),
            self::cpuMicros(),
            is_float($requestedAt) ? max(0, (int) ((microtime(true) - $requestedAt) * 1_000_000)) : 0,
        );
        register_shutdown_function(static fn () => register_shutdown_function($profiler->finish(...)));
        $profiler->engine->start();
    }

    public static function fail(\Throwable $error): void
    {
        (new SessionStore())->clear();
        error_log(sprintf(self::LOG_FORMAT, $error->getMessage()));
    }

    private function finish(): void
    {
        try {
            $measurement = $this->engine->stop();
            $wallMicros = intdiv(hrtime(true) - $this->startedAt, 1000);
            $cpuMicros = self::cpuMicros() - $this->cpuAtStart;
            $address = $this->label->of($this->kind);
            self::finishResponse();
            if (intdiv($this->bootMicros + $wallMicros, 1000) < $this->session->minimumMs || str_starts_with($address, self::OWN_COMMANDS)) {
                return;
            }

            $wpdb = $GLOBALS['wpdb'] ?? null;
            ProfileStore::fromEnvironment()->write($this->session->run, new Profile(
                $this->key,
                $this->session->clock,
                $this->kind,
                $address,
                (int) http_response_code(),
                time(),
                $this->bootMicros,
                $wallMicros,
                $cpuMicros,
                memory_get_peak_usage(),
                $wpdb instanceof \wpdb ? $wpdb->num_queries : 0,
                $measurement,
            ));
        } catch (\Throwable $error) {
            self::fail($error);
        }
    }

    private static function hasOtherTool(): bool
    {
        return extension_loaded('spx') || (function_exists('xdebug_info') && xdebug_info('mode') !== []);
    }

    private static function cpuMicros(): int
    {
        $usage = getrusage();

        return $usage === false ? 0 : ($usage['ru_utime.tv_sec'] + $usage['ru_stime.tv_sec']) * 1_000_000 + $usage['ru_utime.tv_usec'] + $usage['ru_stime.tv_usec'];
    }

    private static function finishResponse(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) {
            session_write_close();
        }

        foreach (['fastcgi_finish_request', 'litespeed_finish_request'] as $finish) {
            if (function_exists($finish)) {
                $finish();

                return;
            }
        }
    }
}
