<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

enum CheckoutRejectionReason: string
{
    case InsufficientBalance = 'insufficient_balance';
    case LockUnavailable = 'lock_unavailable';

    case PersistenceFailure = 'persistence_failure';

    public function customerMessage(): string
    {
        return match ($this) {
            self::InsufficientBalance => __('Je Mino Punten-saldo is net gewijzigd en niet meer toereikend voor deze korting. We hebben de korting verwijderd; controleer het totaal en rond je bestelling opnieuw af.', 'minomarkt'),
            self::LockUnavailable => __('We konden je Mino Punten op dit moment niet controleren. Probeer het over een paar seconden opnieuw.', 'minomarkt'),
            self::PersistenceFailure => __('We konden je Mino Punten niet verwerken. Er is geen betaling gestart. Probeer het over een paar seconden opnieuw.', 'minomarkt'),
        };
    }

    public function orderNote(): string
    {
        return match ($this) {
            self::InsufficientBalance => __('Mino Punten: de korting is bij het afrekenen verwijderd omdat het puntensaldo niet meer toereikend was.', 'minomarkt'),
            self::LockUnavailable => __('Mino Punten: de korting is bij het afrekenen verwijderd omdat het puntensaldo niet kon worden gecontroleerd. De klant kan opnieuw afrekenen.', 'minomarkt'),
            self::PersistenceFailure => __('Mino Punten: de betaling is tegengehouden omdat de puntenboeking niet kon worden opgeslagen. De klant kan opnieuw afrekenen.', 'minomarkt'),
        };
    }

    public function removesCartCoupon(): bool
    {
        return $this === self::InsufficientBalance;
    }
}
