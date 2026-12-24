<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Testing;

final class HiddenMethod
{
    public static function call(object $target, string $method, mixed ...$arguments): mixed
    {
        return (new \ReflectionMethod($target, $method))->invoke($target, ...$arguments);
    }

    /**
     * @param class-string $class
     */
    public static function callOn(string $class, string $method, mixed ...$arguments): mixed
    {
        return self::call((new \ReflectionClass($class))->newInstanceWithoutConstructor(), $method, ...$arguments);
    }
}
