<?php

declare(strict_types=1);

namespace App\Cli\Cache;

abstract class AbstractCacheFlusher implements CacheFlusher
{
    protected function callFunction(string $function, mixed ...$args): bool
    {
        if (!is_callable($function)) {
            return false;
        }

        $function(...$args);

        return true;
    }

    protected function callStatic(string $class, string $method, mixed ...$args): bool
    {
        $callable = [$class, $method];
        if (!is_callable($callable)) {
            return false;
        }

        $callable(...$args);

        return true;
    }

    protected function callFunctionResult(string $function, mixed ...$args): mixed
    {
        if (!is_callable($function)) {
            return null;
        }

        return $function(...$args);
    }
}
