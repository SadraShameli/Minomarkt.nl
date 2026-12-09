<?php

declare(strict_types=1);

namespace App\Schema;

final class OfferPolicy
{
    private const string NO_RETURNS = 'https://schema.org/MerchantReturnNotPermitted';

    /**
     * @return array{seller: array{'@id': string}, shippingDetails: array{'@type': string, shippingDestination: array{'@type': string, addressCountry: string}, doesNotShip: bool}, hasMerchantReturnPolicy: array{'@type': string, applicableCountry: string, returnPolicyCategory: string}}
     */
    public static function pickupFromRestaurant(): array
    {
        $country = (string) wc_get_base_location()['country'];

        return [
            'seller' => SchemaNode::Restaurant->reference(),
            'shippingDetails' => [
                '@type' => 'OfferShippingDetails',
                'shippingDestination' => [
                    '@type' => 'DefinedRegion',
                    'addressCountry' => $country,
                ],
                'doesNotShip' => true,
            ],
            'hasMerchantReturnPolicy' => [
                '@type' => 'MerchantReturnPolicy',
                'applicableCountry' => $country,
                'returnPolicyCategory' => self::NO_RETURNS,
            ],
        ];
    }
}
