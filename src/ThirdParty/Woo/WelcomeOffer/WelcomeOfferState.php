<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\WelcomeOffer;

use App\Order\OrderQuery;

enum WelcomeOfferState: string
{
    case Available = 'available';
    case Applied = 'applied';
    case Used = 'used';

    public static function forVisitor(WelcomeOffer $offer): self
    {
        $user = wp_get_current_user();
        if ($user->exists() && OrderQuery::hasPaidOrder($user->user_email, $user->ID, null)) {
            return self::Used;
        }

        $cart = function_exists('WC') ? WC()->cart : null;

        return $cart instanceof \WC_Cart && $cart->has_discount($offer->code) ? self::Applied : self::Available;
    }
}
