<?php

declare(strict_types=1);

namespace App\ThirdParty\Algolia;

use App\Consent\ConsentChoice;
use App\Consent\ConsentKind;
use App\Core\Bootable;
use App\Core\Config\OptionsRepository;
use App\ThirdParty\Analytics\Measuring;

final class AlgoliaConversions implements Bootable
{
    private const string ATTRIBUTION_META = '_mino_algolia_attribution';

    private const string USER_TOKEN_META = '_mino_algolia_user_token';

    private const string ALLOWED_META = '_mino_algolia_measuring_allowed';

    private const string ALLOWED = '1';

    private const string SENT_META = '_mino_algolia_conversion_sent';

    private const string SENT = '1';

    private const string EVENT_NAME = 'Order Completed';

    private const string EVENT_TYPE = 'conversion';

    private const string EVENT_SUBTYPE = 'purchase';

    private const string ORDER_TOKEN_PREFIX = 'order-';

    /** @var list<\WC_Order> */
    private array $pending = [];

    public function boot(): void
    {
        add_action('woocommerce_checkout_create_order', [$this, 'rememberAttribution']);
        add_action('woocommerce_order_status_changed', [$this, 'queuePaidOrder'], 10, 4);
        add_action('shutdown', [$this, 'pushPending']);
    }

    public function rememberAttribution(\WC_Order $order): void
    {
        if (!Measuring::isOn() || !ConsentChoice::ofVisitor()->allows(ConsentKind::Statistics)) {
            foreach ([self::ALLOWED_META, self::ATTRIBUTION_META, self::USER_TOKEN_META] as $key) {
                $order->delete_meta_data($key);
            }

            return;
        }

        $order->update_meta_data(self::ALLOWED_META, self::ALLOWED);
        $attributions = AlgoliaClickAttribution::fromCookie();
        if ($attributions !== []) {
            $order->update_meta_data(self::ATTRIBUTION_META, array_values(array_map(
                static fn (AlgoliaClickAttribution $attribution): array => $attribution->toOrderMeta(),
                $attributions,
            )));
        }

        $userToken = AlgoliaClickAttribution::userTokenFromCookie();
        if ($userToken !== null) {
            $order->update_meta_data(self::USER_TOKEN_META, $userToken);
        }
    }

    public function queuePaidOrder(int $orderId, string $from, string $to, \WC_Order $order): void
    {
        if ($order->get_meta(self::ALLOWED_META) === self::ALLOWED
            && in_array($to, wc_get_is_paid_statuses(), true) && $order->get_meta(self::SENT_META) !== self::SENT) {
            $this->pending[] = $order;
        }
    }

    public function pushPending(): void
    {
        if ($this->pending === [] || !Measuring::isOn()) {
            return;
        }

        $options = OptionsRepository::instance()->algolia();
        if (!$options->canSearch()) {
            return;
        }

        $client = new AlgoliaInsightsClient($options);
        foreach ($this->pending as $order) {
            try {
                $events = $this->events($order);
                if ($events !== []) {
                    $client->pushEvents($events);
                }

                $order->update_meta_data(self::SENT_META, self::SENT);
                $order->save_meta_data();
            } catch (AlgoliaRequestFailed $exception) {
                error_log(sprintf('[Mino Algolia] Conversion events for order %d failed: %s', $order->get_id(), $exception->getMessage()));
            }
        }

        $this->pending = [];
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function events(\WC_Order $order): array
    {
        $attributions = AlgoliaClickAttribution::fromOrderMeta($order->get_meta(self::ATTRIBUTION_META));
        $storedToken = $order->get_meta(self::USER_TOKEN_META);
        $userToken = is_string($storedToken) && $storedToken !== '' ? $storedToken : self::ORDER_TOKEN_PREFIX . $order->get_id();
        $attributed = [];
        $unattributed = [];

        foreach ($order->get_items() as $item) {
            if (!$item instanceof \WC_Order_Item_Product || $item->get_product_id() <= 0) {
                continue;
            }

            $quantity = max(1, $item->get_quantity());
            $line = new AlgoliaPurchaseLine($item->get_product_id(), (float) $item->get_total() / $quantity, $quantity);
            $attribution = $attributions[$line->productId] ?? null;

            if ($attribution instanceof AlgoliaClickAttribution) {
                $attributed[$attribution->indexName][] = $line->withQueryId($attribution->queryId);
            } else {
                $unattributed[] = $line;
            }
        }

        $events = [];
        foreach ($attributed as $indexName => $lines) {
            $events[] = $this->event((string) $indexName, $lines, $userToken, $order->get_currency());
        }

        if ($unattributed !== []) {
            $events[] = $this->event(AlgoliaIndex::Content->name(), $unattributed, $userToken, $order->get_currency());
        }

        return $events;
    }

    /**
     * @param list<AlgoliaPurchaseLine> $lines
     * @return array<string, mixed>
     */
    private function event(string $indexName, array $lines, string $userToken, string $currency): array
    {
        return [
            'eventName' => self::EVENT_NAME,
            'eventType' => self::EVENT_TYPE,
            'eventSubtype' => self::EVENT_SUBTYPE,
            'index' => $indexName,
            'userToken' => $userToken,
            'objectIDs' => array_map(static fn (AlgoliaPurchaseLine $line): string => (string) $line->productId, $lines),
            'objectData' => array_map(static fn (AlgoliaPurchaseLine $line): array => $line->objectData(), $lines),
            'currency' => $currency,
            'value' => round(array_sum(array_map(static fn (AlgoliaPurchaseLine $line): float => $line->value(), $lines)), 2),
        ];
    }
}
