<?php

declare(strict_types=1);

namespace App\Helpers;

use App\ThirdParty\Checkout\CheckoutView;

final readonly class CheckoutPage
{
    /**
     * @param array<string, mixed> $cart
     * @param list<SavedAddress> $savedAddresses
     */
    public function __construct(
        public CheckoutView $view,
        public string $checkoutUrl,
        public array $cart = [],
        public string $billingHtml = '',
        public string $pickupHtml = '',
        public string $paymentHtml = '',
        public string $orderPayHtml = '',
        public bool $hasPayForm = false,
        public ?OrderThanks $thanks = null,
        public array $savedAddresses = [],
        public bool $savedAddressSelected = false,
        public string $cartFingerprint = '',
    ) {
    }
}
