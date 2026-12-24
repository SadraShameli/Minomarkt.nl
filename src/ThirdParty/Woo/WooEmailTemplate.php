<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

use App\ThirdParty\Notifications\Emails\EmailBrand;
use App\ThirdParty\Notifications\Emails\FulfillmentEmailTables;
use App\ThirdParty\Notifications\Emails\OrderEmailTables;
use App\ThirdParty\Notifications\Emails\Reading\MailRow;
use App\ThirdParty\Notifications\Emails\StockNotificationProduct;
use Timber\Timber;

enum WooEmailTemplate: string
{
    case AdminNewOrder = 'emails/admin-new-order.php';
    case AdminCancelledOrder = 'emails/admin-cancelled-order.php';
    case AdminFailedOrder = 'emails/admin-failed-order.php';
    case AdminOrderWithdrawalRequested = 'emails/admin-order-withdrawal-requested.php';
    case AdminPaymentGatewayEnabled = 'emails/admin-payment-gateway-enabled.php';
    case CustomerCancelledOrder = 'emails/customer-cancelled-order.php';
    case CustomerCompletedOrder = 'emails/customer-completed-order.php';
    case CustomerFailedOrder = 'emails/customer-failed-order.php';
    case CustomerFulfillmentCreated = 'emails/customer-fulfillment-created.php';
    case CustomerFulfillmentDeleted = 'emails/customer-fulfillment-deleted.php';
    case CustomerFulfillmentUpdated = 'emails/customer-fulfillment-updated.php';
    case CustomerInvoice = 'emails/customer-invoice.php';
    case CustomerNote = 'emails/customer-note.php';
    case CustomerOnHoldOrder = 'emails/customer-on-hold-order.php';
    case CustomerOrderWithdrawalRequested = 'emails/customer-order-withdrawal-requested.php';
    case CustomerPosCompletedOrder = 'emails/customer-pos-completed-order.php';
    case CustomerPosRefundedOrder = 'emails/customer-pos-refunded-order.php';
    case CustomerProcessingOrder = 'emails/customer-processing-order.php';
    case CustomerRefundedOrder = 'emails/customer-refunded-order.php';
    case CustomerReviewRequest = 'emails/customer-review-request.php';
    case CustomerStockNotification = 'emails/customer-stock-notification.php';
    case CustomerStockNotificationVerified = 'emails/customer-stock-notification-verified.php';
    case CustomerStockNotificationVerify = 'emails/customer-stock-notification-verify.php';
    case CustomerNewAccount = 'emails/customer-new-account.php';
    case CustomerResetPassword = 'emails/customer-reset-password.php';
    case CustomerVerifyEmail = 'emails/customer-verify-email.php';
    case Header = 'emails/email-header.php';
    case Footer = 'emails/email-footer.php';
    case FulfillmentDetails = 'emails/email-fulfillment-details.php';
    case FulfillmentItems = 'emails/email-fulfillment-items.php';
    case OrderDetails = 'emails/email-order-details.php';
    case OrderItems = 'emails/email-order-items.php';
    case OrderAddresses = 'emails/email-addresses.php';

    public function twig(): string
    {
        return match ($this) {
            self::CustomerReviewRequest => 'emails/customer-shop-review-request.twig',
            default => str_replace('.php', '.twig', $this->value),
        };
    }

    /**
     * @param array<string, mixed> $args
     */
    public function render(array $args): string
    {
        return (string) Timber::compile($this->twig(), $this->context($args));
    }

    /**
     * @param array<string, mixed> $args
     * @return array<string, mixed>
     */
    public function context(array $args): array
    {
        $order = $args['order'] ?? null;

        return array_merge(
            $args,
            EmailBrand::context(),
            ['heading' => (string) ($args['email_heading'] ?? '')],
            $order instanceof \WC_Order ? $this->orderContext($order, $args) : $this->accountContext($args),
        );
    }

    /**
     * @param array<string, mixed> $args
     * @return array<string, mixed>
     */
    private function orderContext(\WC_Order $order, array $args): array
    {
        return match ($this) {
            self::OrderDetails => OrderEmailTables::details($order, $args),
            self::OrderItems => OrderEmailTables::items($order, $args),
            self::OrderAddresses => OrderEmailTables::addresses($order, $args),
            self::FulfillmentDetails => FulfillmentEmailTables::details($order, $args),
            self::FulfillmentItems => FulfillmentEmailTables::items($order, $args),
            self::CustomerFulfillmentCreated,
            self::CustomerFulfillmentUpdated,
            self::CustomerFulfillmentDeleted => FulfillmentEmailTables::mail($order, $args) + self::orderMail($order, $args),
            self::CustomerNote => self::orderMail($order, $args) + [
                'customer_note_html' => wp_kses_post(nl2br(make_clickable((string) wc_wptexturize_order_note((string) ($args['customer_note'] ?? ''))))),
            ],
            default => self::orderMail($order, $args),
        };
    }

    /**
     * @param array<string, mixed> $args
     * @return array<string, mixed>
     */
    private static function orderMail(\WC_Order $order, array $args): array
    {
        $createdAt = $order->get_date_created();
        $hookArgs = [$order, $args['sent_to_admin'] ?? false, $args['plain_text'] ?? false, $args['email'] ?? null];

        return [
            'first_name' => $order->get_billing_first_name(),
            'order_number' => (string) $order->get_order_number(),
            'customer_name' => $order->get_formatted_billing_full_name(),
            'pay_url' => $order->get_checkout_payment_url(),
            'needs_payment' => $order->needs_payment(),
            'order_date' => $createdAt instanceof \WC_DateTime ? wc_format_datetime($createdAt) : '',
            'order_details' => OrderEmailTables::hook('woocommerce_email_order_details', ...$hookArgs),
            'order_meta' => OrderEmailTables::hook('woocommerce_email_order_meta', ...$hookArgs),
            'customer_details' => OrderEmailTables::hook('woocommerce_email_customer_details', ...$hookArgs),
        ];
    }

    /**
     * @param array<string, mixed> $args
     * @return array<string, mixed>
     */
    private function accountContext(array $args): array
    {
        return match ($this) {
            self::CustomerNewAccount => ['myaccount_url' => (string) wc_get_page_permalink('myaccount')],
            self::CustomerResetPassword => ['reset_url' => add_query_arg(
                [
                    'key' => (string) ($args['reset_key'] ?? ''),
                    'id' => (int) ($args['user_id'] ?? 0),
                    'login' => rawurlencode((string) ($args['user_login'] ?? '')),
                ],
                wc_get_endpoint_url('lost-password', '', (string) wc_get_page_permalink('myaccount')),
            )],
            self::CustomerStockNotification,
            self::CustomerStockNotificationVerified,
            self::CustomerStockNotificationVerify => StockNotificationProduct::context($args),
            self::AdminOrderWithdrawalRequested,
            self::CustomerOrderWithdrawalRequested => self::withdrawal($args),
            default => [],
        };
    }

    /**
     * @param array<string, mixed> $args
     * @return array<string, mixed>
     */
    private static function withdrawal(array $args): array
    {
        $rows = [];
        foreach (is_array($args['detail_rows'] ?? null) ? $args['detail_rows'] : [] as $label => $value) {
            $rows[] = new MailRow($label . ':', (string) $value);
        }
        $order = $args['matched_order'] ?? null;

        return [
            'withdrawal_rows' => $rows,
            'matched_order_id' => $order instanceof \WC_Order ? $order->get_id() : 0,
            'matched_order_url' => $order instanceof \WC_Order ? $order->get_edit_order_url() : '',
        ];
    }
}
