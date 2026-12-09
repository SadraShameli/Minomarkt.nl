<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Sms;

enum SmsOutcome: string
{
    case Sent = 'sent';
    case Disabled = 'disabled';
    case NotConfigured = 'not_configured';
    case NoPhone = 'no_phone';
    case InvalidPhone = 'invalid_phone';
    case Failed = 'failed';

    public function isSent(): bool
    {
        return $this === self::Sent;
    }

    public function reason(): string
    {
        return match ($this) {
            self::Sent => __('verstuurd', 'minomarkt'),
            self::Disabled => __('SMS naar klanten staat uit', 'minomarkt'),
            self::NotConfigured => __('SMS-dienst niet ingesteld', 'minomarkt'),
            self::NoPhone => __('geen telefoonnummer', 'minomarkt'),
            self::InvalidPhone => __('ongeldig telefoonnummer', 'minomarkt'),
            self::Failed => __('versturen mislukt', 'minomarkt'),
        };
    }

    public function message(): string
    {
        if ($this->isSent()) {
            return __('Er is een sms naar de klant verstuurd.', 'minomarkt');
        }

        return sprintf(__('Er is geen sms verstuurd (%s).', 'minomarkt'), $this->reason());
    }
}
