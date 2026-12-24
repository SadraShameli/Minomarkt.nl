<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

use App\Core\Bootable;
use App\Helpers\HtmlText;
use App\Helpers\OrderEmailContext;
use Timber\Timber;

final class OrderEmailDetails implements Bootable
{
    public function boot(): void
    {
        add_action('woocommerce_email_before_order_table', [$this, 'render'], 10, 3);
    }

    public function render(\WC_Order $order, bool $sentToAdmin, bool $plainText): void
    {
        $details = OrderEmailContext::build($order, $sentToAdmin);
        $heading = __('Afhaal- en bestelgegevens', 'minomarkt');
        if ($plainText) {
            echo $heading . "\n\n";
            foreach ($details as $detail) {
                echo HtmlText::plain($detail->field->label()) . ': ' . HtmlText::plain($detail->value) . "\n";
            }
            echo "\n";

            return;
        }

        echo (string) Timber::compile('emails/order-summary.twig', EmailBrand::context() + [
            'heading' => $heading,
            'highlights' => array_values(array_filter($details, static fn (OrderEmailDetail $detail): bool => $detail->field->isHighlighted())),
            'details' => array_values(array_filter($details, static fn (OrderEmailDetail $detail): bool => !$detail->field->isHighlighted())),
        ]);
    }
}
