<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Testing;

use App\Customer\Customer;
use App\ThirdParty\Account\Sections\PreferencesSection;
use App\ThirdParty\Checkout\CancellationRefund;
use App\ThirdParty\Loyalty\LedgerTrigger;
use App\ThirdParty\Loyalty\LoyaltyLedgerFailureNotifier;
use App\ThirdParty\Notifications\AdminAlerts;

final readonly class ShopAlertTestMails implements TestMailSource
{
    private const int LOW_STOCK = 3;

    public function __construct(private TestCustomer $customer, private \WC_Order $order)
    {
    }

    /**
     * @return list<TestMail>
     */
    public function mails(): array
    {
        $user = $this->customer->user;
        $order = $this->order;
        $number = $order->get_order_number();
        $trigger = LedgerTrigger::StatusChanged->label();

        return [
            new TestMail('beheer-nieuw-account', 'Beheer: nieuw account', static fn () => (new AdminAlerts())->onNewUser($user->ID)),
            new TestMail('beheer-terugbetaling-mislukt', 'Beheer: terugbetaling mislukt', static fn () => HiddenMethod::callOn(
                CancellationRefund::class,
                'mailAdmin',
                $number,
                html_entity_decode(wp_strip_all_tags(wc_price((float) $order->get_total())), ENT_QUOTES | ENT_HTML5, 'UTF-8'),
                'The payment is already refunded.',
                $order->get_edit_order_url(),
            )),
            $this->loyalty('beheer-punten-mislukt', __('Mino Punten-boeking mislukt', 'minomarkt'), $trigger . ': database error'),
            $this->loyalty('beheer-punten-onvoldoende', __('Mino Punten-saldo onvoldoende', 'minomarkt'), sprintf(__('nodig %1$d punten, beschikbaar %2$d punten', 'minomarkt'), 100, 40)),
            $this->loyalty('beheer-punten-negatief', __('Negatief Mino Punten-saldo', 'minomarkt'), sprintf(__('klant #%1$d heeft een negatief saldo van %2$d punten', 'minomarkt'), $user->ID, -60)),
            $this->loyalty('beheer-punten-overgeslagen', __('Mino Punten-boeking overgeslagen', 'minomarkt'), $trigger),
            new TestMail('beheer-nieuwsbrief-afmelding', 'Beheer: nieuwsbrief-afmelding verwerken', static fn () => HiddenMethod::callOn(
                PreferencesSection::class,
                'reportUnsyncedOptOut',
                Customer::for($user->ID),
                'Brevo',
            )),
            new TestMail('beheer-lage-voorraad', 'Beheer: lage voorraad', fn () => WC()->mailer()->low_stock($this->product(self::LOW_STOCK))),
            new TestMail('beheer-uitverkocht', 'Beheer: uitverkocht', fn () => WC()->mailer()->no_stock($this->product(0))),
            new TestMail('beheer-nabestelling', 'Beheer: nabestelling', fn () => WC()->mailer()->backorder(['product' => $this->product(-2), 'quantity' => 2, 'order_id' => $order->get_id()])),
            new TestMail('beheer-betaalmethode', 'Beheer: betaalmethode ingeschakeld', static fn () => WooEmails::get(\WC_Email_Admin_Payment_Gateway_Enabled::class)->trigger(new \WC_Gateway_COD())),
        ];
    }

    private function loyalty(string $key, string $title, string $detail): TestMail
    {
        $order = $this->order;

        return new TestMail($key, sprintf('Beheer: %s', $title), static fn () => HiddenMethod::callOn(
            LoyaltyLedgerFailureNotifier::class,
            'mailAdmin',
            $order->get_id(),
            $order->get_order_number(),
            $title,
            $detail,
            $order->get_edit_order_url(),
        ));
    }

    private function product(int $stock): \WC_Product
    {
        foreach ($this->order->get_items() as $item) {
            $product = $item instanceof \WC_Order_Item_Product ? $item->get_product() : null;
            if ($product instanceof \WC_Product) {
                $product = clone $product;
                $product->set_manage_stock(true);
                $product->set_stock_quantity($stock);

                return $product;
            }
        }

        throw new \RuntimeException('The test order has no existing product.');
    }
}
