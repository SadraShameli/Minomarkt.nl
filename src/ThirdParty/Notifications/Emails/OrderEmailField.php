<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

enum OrderEmailField
{
    case PickupWindow;
    case PickupMethod;
    case PickupAddress;
    case CollectorName;
    case CollectorPhone;
    case PickupNotes;
    case CreatedAt;
    case Status;
    case PaidAt;
    case Coupons;
    case IncludedDeposit;
    case RefundedTotal;
    case PendingPoints;
    case EarnedPoints;
    case RedeemedPoints;
    case Origin;
    case TransactionReference;

    public function label(): string
    {
        return match ($this) {
            self::PickupWindow => __('Gekozen afhaalmoment', 'minomarkt'),
            self::PickupMethod => __('Ontvangst', 'minomarkt'),
            self::PickupAddress => __('Afhaaladres', 'minomarkt'),
            self::CollectorName => __('Naam afhaler', 'minomarkt'),
            self::CollectorPhone => __('Contacttelefoon', 'minomarkt'),
            self::PickupNotes => __('Afhaalopmerkingen', 'minomarkt'),
            self::CreatedAt => __('Geplaatst op', 'minomarkt'),
            self::Status => __('Bestelstatus', 'minomarkt'),
            self::PaidAt => __('Betaald op', 'minomarkt'),
            self::Coupons => __('Toegepaste kortingen', 'minomarkt'),
            self::IncludedDeposit => __('Inbegrepen statiegeld', 'minomarkt'),
            self::RefundedTotal => __('Terugbetaald bedrag', 'minomarkt'),
            self::PendingPoints => __('Verwachte Mino Punten na afhalen', 'minomarkt'),
            self::EarnedPoints => __('Bijgeschreven Mino Punten', 'minomarkt'),
            self::RedeemedPoints => __('Punten ingezet bij bestelling', 'minomarkt'),
            self::Origin => __('Bestelbron', 'minomarkt'),
            self::TransactionReference => __('Transactiereferentie', 'minomarkt'),
        };
    }

    public function isHighlighted(): bool
    {
        return match ($this) {
            self::PickupWindow, self::PickupAddress => true,
            default => false,
        };
    }
}
