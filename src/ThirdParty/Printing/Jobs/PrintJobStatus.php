<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing\Jobs;

enum PrintJobStatus: string
{
    case Held = 'held';
    case Queued = 'queued';
    case Claimed = 'claimed';
    case Submitting = 'submitting';
    case Submitted = 'submitted';
    case Failed = 'failed';
    case Uncertain = 'uncertain';
    case Cancelled = 'cancelled';

    public function label(): string
    {
        return match ($this) {
            self::Held => __('Wacht op vrijgeven', 'minomarkt'),
            self::Queued => __('In de wachtrij', 'minomarkt'),
            self::Claimed => __('Voorbereiden', 'minomarkt'),
            self::Submitting => __('Verzenden', 'minomarkt'),
            self::Submitted => __('Verzonden naar printer', 'minomarkt'),
            self::Failed => __('Mislukt', 'minomarkt'),
            self::Uncertain => __('Controleer de printer', 'minomarkt'),
            self::Cancelled => __('Geannuleerd', 'minomarkt'),
        };
    }

    public function active(): bool
    {
        return in_array($this, [self::Held, self::Queued, self::Claimed, self::Submitting, self::Failed, self::Uncertain], true);
    }

    public function leased(): bool
    {
        return $this === self::Claimed || $this === self::Submitting;
    }
}
