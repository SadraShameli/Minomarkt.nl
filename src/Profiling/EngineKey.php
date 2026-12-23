<?php

declare(strict_types=1);

namespace App\Profiling;

enum EngineKey: string
{
    case Excimer = 'excimer';

    case TidewaysXhprof = 'tideways_xhprof';

    public static function available(): ?self
    {
        return array_find(self::cases(), static fn (self $key): bool => extension_loaded($key->value));
    }

    public function engine(ProfileSession $session): ProfileEngine
    {
        return match ($this) {
            self::Excimer => new ExcimerEngine($session->clock, $session->periodMs),
            self::TidewaysXhprof => new TidewaysEngine($session->clock),
        };
    }

    public function countsCalls(): bool
    {
        return $this === self::TidewaysXhprof;
    }
}
