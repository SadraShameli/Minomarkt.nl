<?php

declare(strict_types=1);

namespace App\ThirdParty\Checkout;

use App\Core\Bootable;
use App\Core\Config\OptionsRepository;

final class ShoppingGuard implements Bootable
{
    public function __construct(
        private readonly OptionsRepository $options = new OptionsRepository(),
    ) {
    }

    public function boot(): void
    {
        add_action('template_redirect', [$this, 'maybeRedirect']);
    }

    public function maybeRedirect(): void
    {
        if ($this->options->shopping()->isShoppingEnabled()) {
            return;
        }

        $isExistingOrderEndpoint = function_exists('is_wc_endpoint_url')
            && (is_wc_endpoint_url('order-received') || is_wc_endpoint_url('order-pay'));

        if (
            !$isExistingOrderEndpoint && (
                function_exists('is_cart') && is_cart() ||
                function_exists('is_checkout') && is_checkout() ||
                function_exists('is_account_page') && is_account_page()
            )
        ) {
            wp_safe_redirect(home_url('/'));
            exit;
        }
    }
}
