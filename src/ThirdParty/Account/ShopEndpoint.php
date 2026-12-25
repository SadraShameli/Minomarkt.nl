<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

enum ShopEndpoint: string
{
    case Orders = 'orders';
    case Order = 'view-order';
    case Details = 'edit-account';
    case Address = 'edit-address';
    case LostPassword = 'lost-password';

    public function url(string $value): string
    {
        return (string) wc_get_endpoint_url($this->value, $value, (string) wc_get_page_permalink('myaccount'));
    }
}
