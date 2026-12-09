<?php

declare(strict_types=1);

namespace App\Customer\Privacy;

use App\Core\Bootable;
use App\Order\OrderMeta;

final class CustomerPrivacy implements Bootable
{
    private const ID = 'minomarkt-theme';

    /** @param list<PersonalDataSource> $sources */
    public function __construct(private readonly array $sources)
    {
    }

    public function boot(): void
    {
        add_filter('wp_privacy_personal_data_exporters', [$this, 'registerExporter']);
        add_filter('wp_privacy_personal_data_erasers', [$this, 'registerEraser']);
        add_filter('woocommerce_privacy_export_order_personal_data_meta', [$this, 'exportOrderMeta']);
        add_filter('woocommerce_privacy_remove_order_personal_data_meta', [$this, 'removeOrderMeta']);
    }

    /**
     * @param array<string, mixed> $exporters
     * @return array<string, mixed>
     */
    public function registerExporter(array $exporters): array
    {
        $exporters[self::ID] = [
            'exporter_friendly_name' => __('Minomarkt-klantgegevens', 'minomarkt'),
            'callback' => [$this, 'export'],
        ];

        return $exporters;
    }

    /**
     * @param array<string, mixed> $erasers
     * @return array<string, mixed>
     */
    public function registerEraser(array $erasers): array
    {
        $erasers[self::ID] = [
            'eraser_friendly_name' => __('Minomarkt-klantgegevens', 'minomarkt'),
            'callback' => [$this, 'erase'],
        ];

        return $erasers;
    }

    /**
     * @return array{data: list<array{group_id: string, group_label: string, item_id: string, data: list<array{name: string, value: string}>}>, done: bool}
     */
    public function export(string $emailAddress): array
    {
        $data = [];
        $userId = $this->userIdFor($emailAddress);
        if ($userId !== null) {
            foreach ($this->sources as $source) {
                foreach ($source->export($userId) as $item) {
                    $data[] = $item->toArray();
                }
            }
        }

        return [
            'data' => $data,
            'done' => true,
        ];
    }

    /**
     * @return array{items_removed: bool, items_retained: bool, messages: list<string>, done: bool}
     */
    public function erase(string $emailAddress): array
    {
        $result = ErasureResult::none();
        $userId = $this->userIdFor($emailAddress);
        if ($userId !== null) {
            foreach ($this->sources as $source) {
                $result = $result->merge($source->erase($userId));
            }
        }

        return $result->toArray();
    }

    /**
     * @param array<string, string> $meta
     * @return array<string, string>
     */
    public function exportOrderMeta(array $meta): array
    {
        $meta[OrderMeta::COLLECTOR_NAME->value] = __('Naam afhaler', 'minomarkt');
        $meta[OrderMeta::COLLECTOR_PHONE->value] = __('Telefoon afhaler', 'minomarkt');
        $meta[OrderMeta::PICKUP_NOTES->value] = __('Opmerkingen', 'minomarkt');

        return $meta;
    }

    /**
     * @param array<string, string> $meta
     * @return array<string, string>
     */
    public function removeOrderMeta(array $meta): array
    {
        $meta[OrderMeta::COLLECTOR_NAME->value] = 'text';
        $meta[OrderMeta::COLLECTOR_PHONE->value] = 'phone';
        $meta[OrderMeta::PICKUP_NOTES->value] = 'longtext';

        return $meta;
    }

    private function userIdFor(string $emailAddress): ?int
    {
        $user = get_user_by('email', $emailAddress);

        return $user instanceof \WP_User && $user->ID > 0 ? $user->ID : null;
    }
}
