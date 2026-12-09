<?php

declare(strict_types=1);

namespace App\Core\Http;

final class CartAddTiming
{
    private const REQUEST_HEADER = 'HTTP_X_MINO_TIMING';

    private static ?float $wordpressReadyAt = null;

    private function __construct(
        private readonly float $requestStart,
        private readonly float $handlerStart,
    ) {
    }

    public static function markWordPressReady(): void
    {
        if (wp_doing_ajax() && self::requested()) {
            self::$wordpressReadyAt = microtime(true);
        }
    }

    public static function start(): ?self
    {
        $requestStart = $_SERVER['REQUEST_TIME_FLOAT'] ?? null;

        return self::requested() && is_float($requestStart)
            ? new self($requestStart, microtime(true))
            : null;
    }

    public function send(float $responseStart): void
    {
        if (headers_sent()) {
            return;
        }

        $metrics = [];
        $ready = self::$wordpressReadyAt;
        if ($ready !== null && $ready >= $this->requestStart && $ready <= $this->handlerStart) {
            $metrics[] = self::metric('wordpress', $ready - $this->requestStart);
            $metrics[] = self::metric('ajax_dispatch', $this->handlerStart - $ready);
        } else {
            $metrics[] = self::metric('php_before_cart', $this->handlerStart - $this->requestStart);
        }
        $metrics[] = self::metric('cart', $responseStart - $this->handlerStart);
        $metrics[] = self::metric('cart_response', microtime(true) - $responseStart);

        header('Server-Timing: ' . implode(', ', $metrics), false);
    }

    private static function requested(): bool
    {
        return ($_SERVER[self::REQUEST_HEADER] ?? '') === '1';
    }

    private static function metric(string $name, float $seconds): string
    {
        return sprintf('%s;dur=%.1F', $name, max(0.0, $seconds * 1000));
    }
}
