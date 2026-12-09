<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Action\ConfirmationClaim;
use App\Order\Order;
use App\Order\OrderStatus;
use App\ThirdParty\Checkout\RefundPreview;

final readonly class OrderCancelConfirmScreen
{
    public function build(Order $order, RefundPreview $preview, ConfirmationClaim $claim, string $token): Screen
    {
        $summary = OrderLines::timing($order);
        $name = OrderLines::showsPersonalData($order) ? PlainText::fromHtml($order->customerName()) : '';
        if ($name !== '') {
            $summary[] = ScreenLine::text($name);
        }
        $summary[] = new ScreenLine([new TextSpan(OrderLines::total($order) . ' · '), new TextSpan($this->paymentState($preview))], Icon::Money);

        $effects = [new ScreenLine([
            new TextSpan(__('De bestelling krijgt de status ', 'minomarkt')),
            TextSpan::bold(wc_get_order_status_name(OrderStatus::CANCELLED->value)),
        ])];

        if ($preview->isRefundable()) {
            $effects[] = new ScreenLine([
                new TextSpan(__('Je betaalt ', 'minomarkt')),
                TextSpan::bold($preview->amountLabel()),
                new TextSpan(sprintf(__(' terug aan de klant via %s.', 'minomarkt'), $preview->methodLabel())),
            ]);
        }

        return new Screen(
            route: ScreenRoute::Confirm,
            title: sprintf(__('Bestelling #%s annuleren?', 'minomarkt'), $order->number()),
            sections: [
                new ScreenSection(null, $summary),
                new ScreenSection(__('Na je bevestiging', 'minomarkt'), $effects),
                new ScreenSection(null, [new ScreenLine([TextSpan::italic(sprintf(
                    __('Je kunt dit niet terugdraaien. Deze bevestiging verloopt om %s.', 'minomarkt'),
                    wp_date('H:i', $claim->expiresAt->getTimestamp()),
                ))])]),
            ],
            rows: [
                new ButtonRow([Button::cancel(__('‹ Nee, terug', 'minomarkt'), $token)]),
                new ButtonRow([Button::confirm($this->confirmLabel($preview), $token, ButtonTone::Neutral)]),
            ],
            visibility: Visibility::InvokerOnly,
            delivery: new DeliveryOptions(Notify::Silent, true),
            icon: Icon::Cancelled,
        );
    }

    private function paymentState(RefundPreview $preview): string
    {
        if (!$preview->paid) {
            return __('De bestelling is onbetaald. Er volgt geen terugbetaling.', 'minomarkt');
        }

        return $preview->isRefundable()
            ? sprintf(__('betaald via %s', 'minomarkt'), $preview->methodLabel())
            : __('De bestelling is al volledig terugbetaald.', 'minomarkt');
    }

    private function confirmLabel(RefundPreview $preview): string
    {
        return Icon::Cancelled->label($preview->isRefundable()
            ? sprintf(__('Annuleer en betaal %s terug', 'minomarkt'), $preview->amountLabel())
            : __('Ja, annuleer de bestelling', 'minomarkt'));
    }
}
