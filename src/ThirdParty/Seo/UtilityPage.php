<?php

declare(strict_types=1);

namespace App\ThirdParty\Seo;

enum UtilityPage: string
{
    case Account = 'myaccount';
    case Cart = 'cart';
    case Checkout = 'checkout';

    public function id(): ?int
    {
        if (!function_exists('wc_get_page_id')) {
            return null;
        }

        $id = wc_get_page_id($this->value);

        return $id > 0 ? $id : null;
    }
}
