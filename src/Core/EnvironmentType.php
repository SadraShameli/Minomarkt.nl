<?php

declare(strict_types=1);

namespace App\Core;

enum EnvironmentType: string
{
    case Local = 'local';
    case Development = 'development';
    case Staging = 'staging';
    case Production = 'production';

    public static function current(): self
    {
        return self::from(wp_get_environment_type());
    }

    public function isLocalDevelopment(): bool
    {
        return match ($this) {
            self::Local, self::Development => true,
            self::Staging, self::Production => false,
        };
    }
}
