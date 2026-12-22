<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Testing;

use App\Order\OrderStatus;
use Automattic\WooCommerce\Admin\Features\Fulfillments\Fulfillment;
use Automattic\WooCommerce\Enums\OrderStatus as WcOrderStatus;
use Automattic\WooCommerce\Internal\OrderWithdrawal\OrderWithdrawalFormProcessor;
use Automattic\WooCommerce\Internal\StockNotifications\Emails\CustomerStockNotificationEmail;
use Automattic\WooCommerce\Internal\StockNotifications\Emails\CustomerStockNotificationVerifiedEmail;
use Automattic\WooCommerce\Internal\StockNotifications\Emails\CustomerStockNotificationVerifyEmail;

final readonly class OptionalShopTestMails implements TestMailSource
{
    private const string FULFILLMENT_CREATED = 'class-wc-email-customer-fulfillment-created.php';

    private const string FULFILLMENT_UPDATED = 'class-wc-email-customer-fulfillment-updated.php';

    private const string FULFILLMENT_DELETED = 'class-wc-email-customer-fulfillment-deleted.php';

    private const string WITHDRAWAL_CUSTOMER = 'class-wc-email-customer-order-withdrawal-requested.php';

    private const string WITHDRAWAL_ADMIN = 'class-wc-email-order-withdrawal-requested.php';

    private const string REVIEW_REQUEST = 'class-wc-email-customer-review-request.php';

    private const string REVIEW_PAGE = 'review-order';

    public function __construct(private TestCustomer $customer, private TestOrderFactory $orders)
    {
    }

    /**
     * @return list<TestMail>
     */
    public function mails(): array
    {
        $order = $this->orders->order(OrderStatus::RECEIVED->value);
        $partlyRefunded = $this->orders->partlyRefundedOrder(WcOrderStatus::COMPLETED);
        $shipment = self::shipment($order);
        $removedShipment = clone $shipment;
        $removedShipment->set_date_deleted(gmdate('Y-m-d H:i:s'));

        return [
            new TestMail('kassabon-gedeeltelijk-terugbetaald', 'Kassabon, gedeeltelijk terugbetaald', static fn () => self::partlyRefundedReceipt($partlyRefunded)),
            new TestMail('annulering-aangevraagd', 'Annulering aangevraagd', fn () => self::load(self::WITHDRAWAL_CUSTOMER, \WC_Email_Customer_Order_Withdrawal_Requested::class)->trigger($this->withdrawal($order), time())),
            new TestMail('beheer-annulering-aangevraagd', 'Beheer: annulering aangevraagd', fn () => $this->withdrawalForAdmin($order)),
            new TestMail('verzending-aangemaakt', 'Verzending aangemaakt', static fn () => self::withShipmentTables(static fn () => self::load(self::FULFILLMENT_CREATED, \WC_Email_Customer_Fulfillment_Created::class)->trigger($order->get_id(), $shipment, $order))),
            new TestMail('verzending-gewijzigd', 'Verzending gewijzigd', static fn () => self::withShipmentTables(static fn () => self::load(self::FULFILLMENT_UPDATED, \WC_Email_Customer_Fulfillment_Updated::class)->trigger($order->get_id(), $shipment, $order, __('Je pakket komt een dag later aan.', 'minomarkt')))),
            new TestMail('verzending-verwijderd', 'Verzending verwijderd', static fn () => self::withShipmentTables(static fn () => self::load(self::FULFILLMENT_DELETED, \WC_Email_Customer_Fulfillment_Deleted::class)->trigger($order->get_id(), $removedShipment, $order))),
            new TestMail('voorraadmelding-bevestigen', 'Voorraadmelding bevestigen', fn () => (new CustomerStockNotificationVerifyEmail())->trigger($this->stockNotification($order))),
            new TestMail('voorraadmelding-bevestigd', 'Voorraadmelding bevestigd', fn () => (new CustomerStockNotificationVerifiedEmail())->trigger($this->stockNotification($order))),
            new TestMail('weer-op-voorraad', 'Weer op voorraad', fn () => (new CustomerStockNotificationEmail())->trigger($this->stockNotification($order))),
            new TestMail('beoordeling-woocommerce', 'Beoordeling vragen, van WooCommerce', static fn () => self::reviewRequest($order)),
        ];
    }

    /**
     * @template T of \WC_Email
     * @param class-string<T> $class
     * @return T
     */
    private static function load(string $file, string $class): \WC_Email
    {
        WC()->mailer();
        if (!class_exists($class, false)) {
            require_once WC()->plugin_path() . '/includes/emails/' . $file;
        }

        return new $class();
    }

    private static function partlyRefundedReceipt(\WC_Order $order): void
    {
        $email = WooEmails::get(\WC_Email_Customer_POS_Refunded_Order::class);
        $email->object = $order;
        $email->partial_refund = true;
        $email->recipient = $order->get_billing_email();
        $email->placeholders['{order_number}'] = $order->get_order_number();
        $email->send($email->recipient, $email->get_subject(), $email->get_content(), $email->get_headers(), []);
    }

    private static function reviewRequest(\WC_Order $order): void
    {
        $email = self::load(self::REVIEW_REQUEST, \WC_Email_Customer_Review_Request::class);
        $email->object = $order;
        $email->recipient = $order->get_billing_email();
        $email->placeholders['{order_number}'] = $order->get_order_number();
        $email->placeholders['{order_date}'] = wc_format_datetime($order->get_date_created() ?? new \WC_DateTime());
        $reviewPage = static fn (string $url): string => $url ?: home_url('/' . self::REVIEW_PAGE . '/');
        add_filter('woocommerce_review_order_url', $reviewPage);

        try {
            $email->send($email->recipient, $email->get_subject(), $email->get_content(), $email->get_headers(), []);
        } finally {
            remove_filter('woocommerce_review_order_url', $reviewPage);
        }
    }

    private function withdrawalForAdmin(\WC_Order $order): void
    {
        $warning = HiddenMethod::callOn(OrderWithdrawalFormProcessor::class, 'get_withdrawal_window_warning_message');

        self::load(self::WITHDRAWAL_ADMIN, \WC_Email_Order_Withdrawal_Requested::class)->trigger($this->withdrawal($order), $order, time(), true, is_string($warning) ? $warning : '');
    }

    /**
     * @return array<string, string>
     */
    private function withdrawal(\WC_Order $order): array
    {
        return [
            OrderWithdrawalFormProcessor::FIELD_FIRST_NAME => $this->customer->billing['first_name'],
            OrderWithdrawalFormProcessor::FIELD_LAST_NAME => $this->customer->billing['last_name'],
            OrderWithdrawalFormProcessor::FIELD_EMAIL => $this->customer->user->user_email,
            OrderWithdrawalFormProcessor::FIELD_ORDER_NUMBER => $order->get_order_number(),
            OrderWithdrawalFormProcessor::FIELD_WITHDRAWAL_TYPE => OrderWithdrawalFormProcessor::WITHDRAWAL_TYPE_FULL,
            OrderWithdrawalFormProcessor::FIELD_ADDITIONAL_DETAILS => __('Ik kan toch niet op tijd komen.', 'minomarkt'),
        ];
    }

    private function stockNotification(\WC_Order $order): TestStockNotification
    {
        foreach ($order->get_items() as $item) {
            $product = $item instanceof \WC_Order_Item_Product ? $item->get_product() : null;
            if ($product instanceof \WC_Product) {
                return TestStockNotification::for($this->customer, $product);
            }
        }

        throw new \RuntimeException('The test order has no existing product.');
    }

    private static function shipment(\WC_Order $order): Fulfillment
    {
        $shipment = new Fulfillment();
        $shipment->set_items(array_values(array_map(
            static fn (\WC_Order_Item $item): array => ['item_id' => $item->get_id(), 'qty' => $item->get_quantity()],
            $order->get_items(),
        )));
        $shipment->set_tracking_number('3STEST123456789');
        $shipment->set_shipment_provider('postnl');
        $shipment->add_meta_data('_provider_name', 'PostNL');
        $shipment->set_tracking_url('https://jouw.postnl.nl/track-and-trace/');

        return $shipment;
    }

    /**
     * @param \Closure(): mixed $send
     */
    private static function withShipmentTables(\Closure $send): void
    {
        $mailer = WC()->mailer();
        $details = [$mailer, 'fulfillment_details'];
        $meta = [$mailer, 'fulfillment_meta'];
        $addDetails = has_action('woocommerce_email_fulfillment_details', $details) === false;

        if ($addDetails) {
            add_action('woocommerce_email_fulfillment_details', $details, 10, 5);
            add_action('woocommerce_email_fulfillment_meta', $meta, 30, 4);
        }

        try {
            $send();
        } finally {
            if ($addDetails) {
                remove_action('woocommerce_email_fulfillment_details', $details, 10);
                remove_action('woocommerce_email_fulfillment_meta', $meta, 30);
            }
        }
    }
}
