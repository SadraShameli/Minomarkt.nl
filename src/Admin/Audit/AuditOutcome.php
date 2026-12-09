<?php

declare(strict_types=1);

namespace App\Admin\Audit;

use App\Admin\Screen\Icon;

enum AuditOutcome: string
{
    case Success = 'success';

    case Failure = 'failure';

    case Denied = 'denied';

    case Cancelled = 'cancelled';

    case Expired = 'expired';

    public function label(): string
    {
        return match ($this) {
            self::Success => __('gelukt', 'minomarkt'),
            self::Failure => __('mislukt', 'minomarkt'),
            self::Denied => __('geweigerd', 'minomarkt'),
            self::Cancelled => __('geannuleerd', 'minomarkt'),
            self::Expired => __('verlopen', 'minomarkt'),
        };
    }

    public function icon(): Icon
    {
        return match ($this) {
            self::Success => Icon::Success,
            self::Failure => Icon::Warning,
            self::Denied => Icon::Locked,
            self::Cancelled => Icon::Close,
            self::Expired => Icon::Time,
        };
    }

    public static function fromArgument(string $argument): ?self
    {
        $normalized = mb_strtolower(trim($argument));
        foreach (self::cases() as $outcome) {
            if ($normalized === $outcome->value || $normalized === mb_strtolower($outcome->label())) {
                return $outcome;
            }
        }

        return null;
    }
}
