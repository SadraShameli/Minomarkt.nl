<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\ReviewRequest;

enum ReviewRequestOutcome: string
{
    case Sent = 'sent';
    case NotPickedUp = 'not_picked_up';
    case CompletedEarlier = 'completed_earlier';
    case NoEmail = 'no_email';
    case BulkClosed = 'bulk_closed';
    case NoConsent = 'no_consent';
    case OptedOut = 'opted_out';
    case RecentlyAsked = 'recently_asked';
    case NothingToAsk = 'nothing_to_ask';

    public function isFinal(): bool
    {
        return match ($this) {
            self::Sent, self::NoEmail, self::BulkClosed, self::NoConsent, self::OptedOut => true,
            self::NotPickedUp, self::CompletedEarlier, self::RecentlyAsked, self::NothingToAsk => false,
        };
    }

    public function label(): string
    {
        return match ($this) {
            self::Sent => 'sent',
            self::NotPickedUp => 'skipped: not picked up',
            self::CompletedEarlier => 'skipped: completed before the start of these requests',
            self::NoEmail => 'skipped: no valid billing email',
            self::BulkClosed => 'skipped: closed in bulk',
            self::NoConsent => 'skipped: no marketing notice or objected at checkout',
            self::OptedOut => 'skipped: email is on the opt-out list',
            self::RecentlyAsked => 'skipped: asked within the cooldown',
            self::NothingToAsk => 'skipped: no reviewable product and no Google link',
        };
    }

    public function staffLabel(): string
    {
        return match ($this) {
            self::Sent => __('krijgt een verzoek', 'minomarkt'),
            self::NotPickedUp => __('niet opgehaald', 'minomarkt'),
            self::CompletedEarlier => __('afgerond voordat dit verzoek bestond', 'minomarkt'),
            self::NoEmail => __('geen geldig e-mailadres', 'minomarkt'),
            self::BulkClosed => __('in bulk afgesloten', 'minomarkt'),
            self::NoConsent => __('geen toestemming bij het afrekenen', 'minomarkt'),
            self::OptedOut => __('afgemeld voor e-mail', 'minomarkt'),
            self::RecentlyAsked => __('onlangs al gevraagd', 'minomarkt'),
            self::NothingToAsk => __('niets om te beoordelen', 'minomarkt'),
        };
    }
}
