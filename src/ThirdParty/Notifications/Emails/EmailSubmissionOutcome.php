<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

enum EmailSubmissionOutcome: string
{
    case Accepted = 'accepted';
    case AlreadyAccepted = 'already_accepted';
    case Disabled = 'disabled';
    case Ineligible = 'ineligible';
    case MissingRecipient = 'missing_recipient';
    case Failed = 'failed';
    case Busy = 'busy';

    public function shouldRetry(): bool
    {
        return in_array($this, [self::Failed, self::MissingRecipient, self::Busy], true);
    }

    public function label(): string
    {
        return match ($this) {
            self::Accepted => __('verstuurd', 'minomarkt'),
            self::AlreadyAccepted => __('eerder verstuurd', 'minomarkt'),
            self::Disabled => __('e-mail uitgeschakeld', 'minomarkt'),
            self::Ineligible => __('niet meer van toepassing', 'minomarkt'),
            self::MissingRecipient => __('geen ontvanger', 'minomarkt'),
            self::Failed => __('verzenden mislukt', 'minomarkt'),
            self::Busy => __('verzending wordt al verwerkt', 'minomarkt'),
        };
    }
}
