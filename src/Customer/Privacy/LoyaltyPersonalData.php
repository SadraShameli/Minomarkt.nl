<?php

declare(strict_types=1);

namespace App\Customer\Privacy;

use App\ThirdParty\Loyalty\LoyaltyAccount;
use App\ThirdParty\Loyalty\LoyaltyEntry;
use App\ThirdParty\Loyalty\OrderLedgerReconciler;

final class LoyaltyPersonalData implements PersonalDataSource
{
    private const GROUP_ID = 'mino-punten';

    public function export(int $userId): array
    {
        $account = LoyaltyAccount::loadFor($userId);
        $entries = $account->entries();
        if ($entries === []) {
            return [];
        }

        $orderNumbers = $this->orderNumbers($entries);
        $groupLabel = __('Mino Punten', 'minomarkt');
        $items = [
            new PersonalDataItem(self::GROUP_ID, $groupLabel, self::GROUP_ID . '-saldo', [
                new PersonalDataField(__('Saldo', 'minomarkt'), (string) $account->balance()),
            ]),
        ];

        foreach ($entries as $index => $entry) {
            $fields = [
                PersonalDataField::date(__('Datum', 'minomarkt'), $entry->date),
                new PersonalDataField(__('Soort', 'minomarkt'), $entry->type->label()),
                new PersonalDataField(__('Punten', 'minomarkt'), (string) $entry->points),
            ];

            if ($entry->orderId > 0) {
                $fields[] = new PersonalDataField(__('Bestelling', 'minomarkt'), $orderNumbers[$entry->orderId] ?? (string) $entry->orderId);
            }

            $items[] = new PersonalDataItem(self::GROUP_ID, $groupLabel, sprintf('%s-%d', self::GROUP_ID, $index), $fields);
        }

        return $items;
    }

    public function erase(int $userId): ErasureResult
    {
        try {
            (new OrderLedgerReconciler())->voidOpenOrdersFor($userId);
            $forgotten = LoyaltyAccount::forget($userId);
        } catch (\Throwable $exception) {
            return new ErasureResult(false, true, [
                sprintf(__('Mino Punten konden niet volledig worden gewist: %s', 'minomarkt'), $exception->getMessage()),
            ]);
        }

        if (!$forgotten) {
            return ErasureResult::none();
        }

        return new ErasureResult(true, false, [
            __('Mino Punten: de boekingen zijn losgekoppeld van het account. Punten, datums en bestelnummers blijven anoniem bewaard voor de administratie.', 'minomarkt'),
        ]);
    }

    /**
     * @param array<int, LoyaltyEntry> $entries
     * @return array<int, string>
     */
    private function orderNumbers(array $entries): array
    {
        $orderIds = [];
        foreach ($entries as $entry) {
            if ($entry->orderId > 0) {
                $orderIds[$entry->orderId] = $entry->orderId;
            }
        }

        if ($orderIds === []) {
            return [];
        }

        $orders = wc_get_orders([
            'post__in' => array_values($orderIds),
            'limit' => -1,
        ]);

        $numbers = [];
        foreach (is_array($orders) ? $orders : [] as $order) {
            $numbers[$order->get_id()] = $order->get_order_number();
        }

        return $numbers;
    }
}
