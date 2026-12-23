<?php

declare(strict_types=1);

namespace App\ThirdParty\Checkout;

use App\Core\Bootable;
use App\Core\Config\ShopSwitch;
use App\Customer\EmailAddress;
use App\Customer\GeneratedPassword;
use App\ThirdParty\Account\MagicLinkPurpose;
use App\Order\Order;
use App\Order\OrderHook;

final class GuestCheckout implements Bootable
{
    private const ACCOUNT_PRIORITY = 5;

    public function boot(): void
    {
        add_filter('pre_option_woocommerce_enable_guest_checkout', static fn (): string => ShopSwitch::On->value);
        add_filter('pre_option_woocommerce_enable_signup_and_login_from_checkout', static fn (): string => ShopSwitch::Off->value);
        add_filter('pre_option_woocommerce_enable_checkout_login_reminder', static fn (): string => ShopSwitch::On->value);

        foreach (OrderHook::processingTransitions() as $hook) {
            add_action($hook->value, [$this, 'createAccountForPaidOrder'], self::ACCOUNT_PRIORITY, 2);
        }
    }

    public function createAccountForPaidOrder(int $orderId, ?\WC_Order $order = null): void
    {
        $order = $order instanceof \WC_Order ? $order : wc_get_order($orderId);
        if (!$order instanceof \WC_Order) {
            return;
        }

        $wrapped = Order::from($order);
        if ((int) $order->get_customer_id() > 0 || !$wrapped->hasAccountOptIn()) {
            return;
        }

        $email = (string) $order->get_billing_email();
        if ($email !== '' && is_email($email) && !EmailAddress::isTooLong($email)) {
            $this->attachAccount($order, $email);
        }

        $wrapped->clearAccountOptIn();
    }

    private function attachAccount(\WC_Order $order, string $email): void
    {
        if (email_exists($email)) {
            Order::from($order)->markAccountLinkPending();

            return;
        }

        $userId = wp_insert_user([
            'user_login' => $email,
            'user_email' => $email,
            'user_pass' => wp_generate_password(32, true, true),
            'first_name' => $order->get_billing_first_name(),
            'last_name' => $order->get_billing_last_name(),
            'role' => 'customer',
        ]);

        if (is_wp_error($userId)) {
            return;
        }

        GeneratedPassword::record((int) $userId);

        $customer = new \WC_Customer((int) $userId);
        $customer->set_billing_first_name($order->get_billing_first_name());
        $customer->set_billing_last_name($order->get_billing_last_name());
        $customer->set_billing_email($email);
        $customer->set_billing_phone($order->get_billing_phone());
        $customer->save();

        $order->set_customer_id((int) $userId);
        $order->save();

        do_action('mino_magic_link_issue', (int) $userId, MagicLinkPurpose::CheckoutAccount->value);
    }
}
