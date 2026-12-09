<?php

declare(strict_types=1);

namespace App\Cli;

use App\Admin\Screen\ScreenRoute;
use App\Product\PreorderCatalog;
use App\Product\PreorderWindow;

final class PreordersCommand extends Command
{
    private const LIST = 'list';

    private const DATE_FORMAT = 'Y-m-d';

    private const DATE_TIME_FORMAT = 'Y-m-d H:i';

    private const COLUMNS = ['ID', 'name', 'pickup_date', 'order_until', 'open', 'in_stock', 'remaining'];

    protected string $name = 'mino preorders';

    protected string $shortDesc = 'Voorbestellingen vanaf vandaag: "list" met afhaaldatum, bestellen-tot, open/gesloten en plekken over. --format=table|csv|json. Alleen-lezen.';

    public function __construct(
        private readonly ScreenPrinter $screens,
        private readonly PreorderCatalog $catalog,
    ) {
    }

    public function handle(array $args, array $assoc): void
    {
        if (($args[0] ?? self::LIST) !== self::LIST) {
            \WP_CLI::error(sprintf('Gebruik: wp %s %s [--format=table|csv|json]', $this->name, self::LIST));

            return;
        }

        $format = TableFormat::fromAssoc($assoc);
        if ($format === null || $this->screens->authorize(ScreenRoute::Preorders, $assoc) === null) {
            return;
        }

        $windows = $this->catalog->upcoming();
        if ($windows === []) {
            \WP_CLI::log('Geen voorbestellingen gepland.');

            return;
        }

        $format->print(array_map($this->row(...), $windows), self::COLUMNS);
    }

    /**
     * @return array<string, int|string>
     */
    private function row(PreorderWindow $window): array
    {
        return [
            'ID' => $window->productId,
            'name' => $window->name,
            'pickup_date' => $window->preorder->pickupDate->format(self::DATE_FORMAT),
            'order_until' => $window->preorder->orderUntil->format(self::DATE_TIME_FORMAT),
            'open' => $window->isOpen ? 'ja' : 'nee',
            'in_stock' => $window->inStock ? 'ja' : 'nee',
            'remaining' => $window->remaining ?? '',
        ];
    }
}
