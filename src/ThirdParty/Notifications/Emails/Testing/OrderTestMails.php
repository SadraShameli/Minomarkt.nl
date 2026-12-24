<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Testing;

use App\Order\OrderStatus;
use App\ThirdParty\Notifications\Emails\AbstractCustomerOrderEmail;
use App\ThirdParty\Notifications\Emails\EmailSubmissionOutcome;
use App\ThirdParty\Notifications\Emails\PickupCancelledEmail;
use App\ThirdParty\Notifications\Emails\PickupConfirmationEmail;
use App\ThirdParty\Notifications\Emails\PickupReadyEmail;
use App\ThirdParty\Notifications\Emails\PickupReminderEmail;
use App\ThirdParty\Notifications\Emails\ReviewRequestEmail;
use Automattic\WooCommerce\Enums\OrderStatus as WcOrderStatus;

final readonly class OrderTestMails implements TestMailSource
{
    public function __construct(private TestOrderFactory $orders)
    {
    }

    /**
     * @return list<TestMail>
     */
    public function mails(): array
    {
        $received = $this->orders->order(OrderStatus::RECEIVED->value);
        $refunded = $this->orders->refundedOrder();
        $partlyRefunded = $this->orders->partlyRefundedOrder(OrderStatus::PICKED_UP->value);
        $discounted = $this->orders->discountedOrder(OrderStatus::RECEIVED->value);

        return [
            $this->theme('afhaalbevestiging', 'Afhaalbevestiging', PickupConfirmationEmail::class, $received),
            $this->theme('afhaalbevestiging-contant', 'Afhaalbevestiging, contant betalen', PickupConfirmationEmail::class, $this->orders->cashOrder(OrderStatus::RECEIVED->value)),
            ...($discounted !== null ? [$this->theme('afhaalbevestiging-korting', 'Afhaalbevestiging met korting', PickupConfirmationEmail::class, $discounted)] : []),
            $this->theme('afhaalherinnering', 'Afhaalherinnering', PickupReminderEmail::class, $received),
            $this->theme('klaar-om-op-te-halen', 'Klaar om op te halen', PickupReadyEmail::class, $this->orders->order(OrderStatus::READY_PICKUP->value)),
            $this->cancelled('geannuleerd', 'Geannuleerd', $this->orders->order(OrderStatus::CANCELLED->value), OrderStatus::RECEIVED->value),
            $this->cancelled('geannuleerd-niet-betaald', 'Geannuleerd, niet betaald', $this->orders->order(OrderStatus::CANCELLED->value, false), WcOrderStatus::PENDING),
            $this->theme('beoordeling', 'Beoordeling vragen', ReviewRequestEmail::class, $this->orders->order(OrderStatus::PICKED_UP->value)),

            $this->woo('bestelling-ontvangen', 'Bestelling ontvangen', \WC_Email_Customer_Processing_Order::class, $received),
            $this->woo('afgerond', 'Bestelling afgerond', \WC_Email_Customer_Completed_Order::class, $this->orders->order(WcOrderStatus::COMPLETED)),
            $this->woo('geannuleerd-standaard', 'Geannuleerd, standaard', \WC_Email_Customer_Cancelled_Order::class, $this->orders->order(OrderStatus::CANCELLED->value)),
            $this->woo('in-de-wacht', 'In de wacht', \WC_Email_Customer_On_Hold_Order::class, $this->orders->order(WcOrderStatus::ON_HOLD)),
            $this->woo('betaling-mislukt', 'Betaling mislukt', \WC_Email_Customer_Failed_Order::class, $this->orders->order(WcOrderStatus::FAILED)),
            $this->woo('betaallink', 'Betaallink', \WC_Email_Customer_Invoice::class, $this->orders->order(WcOrderStatus::PENDING)),
            $this->woo('factuur', 'Bestelgegevens, betaald', \WC_Email_Customer_Invoice::class, $received),
            $this->woo('terugbetaald', 'Terugbetaald', \WC_Email_Customer_Refunded_Order::class, $refunded, self::refund(false)),
            $this->woo('gedeeltelijk-terugbetaald', 'Gedeeltelijk terugbetaald', \WC_Email_Customer_Refunded_Order::class, $partlyRefunded, self::refund(true)),
            $this->woo('notitie', 'Notitie bij bestelling', \WC_Email_Customer_Note::class, $received, static function (\WC_Email $email): void {
                if ($email instanceof \WC_Email_Customer_Note) {
                    $email->customer_note = __('We hebben je bestelling iets eerder klaar dan gepland. Je kunt hem al komen halen.', 'minomarkt');
                }
            }),
            $this->woo('kassabon', 'Kassabon', \WC_Email_Customer_POS_Completed_Order::class, $this->orders->order(WcOrderStatus::COMPLETED)),
            $this->woo('kassabon-terugbetaald', 'Kassabon, terugbetaald', \WC_Email_Customer_POS_Refunded_Order::class, $refunded),

            $this->woo('beheer-nieuwe-bestelling', 'Beheer: nieuwe bestelling', \WC_Email_New_Order::class, $received),
            $this->woo('beheer-geannuleerd', 'Beheer: bestelling geannuleerd', \WC_Email_Cancelled_Order::class, $this->orders->order(OrderStatus::CANCELLED->value)),
            $this->woo('beheer-mislukt', 'Beheer: bestelling mislukt', \WC_Email_Failed_Order::class, $this->orders->order(WcOrderStatus::FAILED)),
        ];
    }

    /**
     * @param class-string<AbstractCustomerOrderEmail> $class
     */
    private function theme(string $key, string $label, string $class, \WC_Order $order): TestMail
    {
        return new TestMail($key, $label, static function () use ($class, $order): void {
            self::submit(WooEmails::get($class), $order);
        });
    }

    private function cancelled(string $key, string $label, \WC_Order $order, string $from): TestMail
    {
        return new TestMail($key, $label, static function () use ($order, $from): void {
            WooEmails::get(PickupCancelledEmail::class)->triggerCancelled($order->get_id(), $order, ['from' => $from]);
        });
    }

    /**
     * @param class-string<\WC_Email> $class
     * @param (\Closure(\WC_Email): void)|null $prepare
     */
    private function woo(string $key, string $label, string $class, \WC_Order $order, ?\Closure $prepare = null): TestMail
    {
        return new TestMail($key, $label, static function () use ($class, $order, $prepare): void {
            $email = WooEmails::get($class);
            $email->object = $order;
            $email->recipient = $order->get_billing_email();
            $email->placeholders['{order_number}'] = $order->get_order_number();
            $email->placeholders['{order_date}'] = wc_format_datetime($order->get_date_created() ?? new \WC_DateTime());
            $email->placeholders['{order_billing_full_name}'] = $order->get_formatted_billing_full_name();
            if ($prepare !== null) {
                $prepare($email);
            }

            $email->send($email->recipient, $email->get_subject(), $email->get_content(), $email->get_headers(), $email->get_attachments());
        });
    }

    private static function submit(AbstractCustomerOrderEmail $email, \WC_Order $order): void
    {
        $outcome = $email->submit($order->get_id(), $order);
        if ($outcome !== EmailSubmissionOutcome::Accepted) {
            throw new \RuntimeException(sprintf('%s: %s', $email::class, $outcome->name));
        }
    }

    /**
     * @return \Closure(\WC_Email): void
     */
    private static function refund(bool $partial): \Closure
    {
        return static function (\WC_Email $email) use ($partial): void {
            if ($email instanceof \WC_Email_Customer_Refunded_Order) {
                $email->partial_refund = $partial;
                $email->id = $partial ? 'customer_partially_refunded_order' : 'customer_refunded_order';
            }
        };
    }
}
