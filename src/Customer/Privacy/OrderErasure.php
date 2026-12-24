<?php

declare(strict_types=1);

namespace App\Customer\Privacy;

use App\Order\OrderStatus;

final class OrderErasure
{
    private const string DONE = '_anonymized';

    /**
     * @param list<int> $orderIds
     */
    public function erase(array $orderIds): ErasureResult
    {
        $result = ErasureResult::none();
        foreach ($orderIds as $orderId) {
            $order = wc_get_order($orderId);
            if ($order instanceof \WC_Order && $order->get_meta(self::DONE) !== 'yes') {
                $result = $result->merge($this->eraseOne($order));
            }
        }

        return $result;
    }

    private function eraseOne(\WC_Order $order): ErasureResult
    {
        if ($order->has_status(OrderStatus::activeValues())) {
            return new ErasureResult(false, true, [
                sprintf(__('Bestelling %s moet nog worden opgehaald. Verwijder de gegevens daarna opnieuw.', 'minomarkt'), $order->get_order_number()),
            ]);
        }
        \WC_Privacy_Erasers::remove_order_personal_data($order);

        return new ErasureResult(true, false, [
            sprintf(__('Naam, telefoon en opmerkingen verwijderd uit bestelling %s.', 'minomarkt'), $order->get_order_number()),
        ]);
    }
}
