<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

enum LedgerTrigger: string
{
    case Checkout = 'checkout';
    case OrderSaved = 'order_saved';
    case StatusChanged = 'status_changed';
    case Refund = 'refund';
    case Trash = 'trash';
    case Delete = 'delete';
    case GuestClaim = 'guest_claim';
    case Reassignment = 'reassignment';
    case Erasure = 'erasure';
    case Manual = 'manual';

    public function label(): string
    {
        return match ($this) {
            self::Checkout => __('afrekenen', 'minomarkt'),
            self::OrderSaved => __('bestelling opgeslagen', 'minomarkt'),
            self::StatusChanged => __('statuswijziging', 'minomarkt'),
            self::Refund => __('terugbetaling', 'minomarkt'),
            self::Trash => __('naar prullenbak', 'minomarkt'),
            self::Delete => __('bestelling verwijderd', 'minomarkt'),
            self::GuestClaim => __('gastbestelling gekoppeld', 'minomarkt'),
            self::Reassignment => __('klant gewijzigd', 'minomarkt'),
            self::Erasure => __('persoonsgegevens gewist', 'minomarkt'),
            self::Manual => __('handmatig', 'minomarkt'),
        };
    }
}
