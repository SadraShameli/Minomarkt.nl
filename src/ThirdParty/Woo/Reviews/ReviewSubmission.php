<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\Reviews;

enum ReviewSubmission: string
{
    case Pending = 'pending';
    case Published = 'published';

    public static function fromApproved(int|string $approved): self
    {
        return (string) $approved === '1' ? self::Published : self::Pending;
    }

    public function message(): string
    {
        return match ($this) {
            self::Pending => __('Bedankt voor je beoordeling! We controleren elke beoordeling voordat deze online komt.', 'minomarkt'),
            self::Published => __('Bedankt voor je beoordeling! Deze staat nu online.', 'minomarkt'),
        };
    }
}
