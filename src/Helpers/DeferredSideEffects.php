<?php

declare(strict_types=1);

namespace App\Helpers;

final class DeferredSideEffects
{
    private static bool $deferring = false;

    /** @var list<\Closure(): void> */
    private static array $queue = [];

    /**
     * @param \Closure(): void $effect
     */
    public static function run(\Closure $effect): void
    {
        if (self::$deferring) {
            self::$queue[] = $effect;

            return;
        }

        $effect();
    }

    public static function begin(): void
    {
        self::$deferring = true;
    }

    public static function flush(): void
    {
        self::$deferring = false;

        while (self::$queue !== []) {
            $effect = array_shift(self::$queue);

            try {
                $effect();
            } catch (\Throwable $e) {
                error_log(sprintf('[Mino deferred side effect] %s: %s', $e::class, $e->getMessage()));
            }
        }
    }
}
