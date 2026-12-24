<?php

declare(strict_types=1);

namespace App\Profiling;

final class FunctionName
{
    private const string PLUMBING = '/^(?:WP_Hook::|apply_filters|do_action|call_user_func|load_template|locate_template|wp$|WP::main$)|\.php$/';

    public static function isPlumbing(string $name): bool
    {
        return preg_match(self::PLUMBING, $name) === 1;
    }

    public static function withoutServerPath(string $names): string
    {
        return str_replace([ABSPATH, "\0"], ['', ':'], $names);
    }
}
