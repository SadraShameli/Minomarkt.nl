<?php

declare(strict_types=1);

namespace App\ThirdParty\Checkout;

use App\Core\Bootable;
use App\Core\Config\OptionsRepository;

final class ShoppingGuard implements Bootable
{
    private const int BEFORE_OTHER_CHECKS = 5;

    public function __construct(
        private readonly OptionsRepository $options = new OptionsRepository(),
    ) {
    }

    public function boot(): void
    {
        add_action('template_redirect', [$this, 'maybeRedirect']);
        add_filter('woocommerce_add_to_cart_validation', [$this, 'refuseAddition'], self::BEFORE_OTHER_CHECKS);
        add_action('woocommerce_store_api_validate_add_to_cart', [$this, 'refuseApiAddition'], self::BEFORE_OTHER_CHECKS);
        add_action('woocommerce_check_cart_items', [$this, 'refuseOrder']);
    }

    public function refuseAddition(bool $passed): bool
    {
        if (!$passed || $this->options->shopping()->isShoppingEnabled()) {
            return $passed;
        }
        wc_add_notice(self::closedMessage(), 'error');

        return false;
    }

    public function refuseApiAddition(): void
    {
        if (!$this->options->shopping()->isShoppingEnabled()) {
            throw new \WC_REST_Exception(CheckoutRejection::ShoppingDisabled->value, self::closedMessage(), 409);
        }
    }

    public function refuseOrder(): void
    {
        if (!$this->options->shopping()->isShoppingEnabled()) {
            wc_add_notice(self::closedMessage(), 'error', CheckoutRejection::ShoppingDisabled->noticeData());
        }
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

    private static function closedMessage(): string
    {
        return __('Online bestellen staat op dit moment uit.', 'minomarkt');
    }
}
