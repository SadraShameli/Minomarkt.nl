<?php

declare(strict_types=1);

namespace App\Cli;

use App\Admin\Screen\ScreenRoute;
use App\Product\DepositAuditQuery;
use App\Product\DepositAuditRow;
use App\Product\DepositClass;

final class DepositAuditCommand extends Command
{
    private const COLUMNS = ['ID', 'name', 'price', 'deposit_class', 'deposit', 'price_minus_deposit', 'option_groups'];

    protected string $name = 'mino deposit audit';

    protected string $shortDesc = 'Toon elk product met een statiegeldklasse, plus elk product in --category=<slug>, met prijs, statiegeld en aantal optiegroepen. --format=table|csv|json. Alleen-lezen.';

    public function __construct(
        private readonly ScreenPrinter $screens,
        private readonly DepositAuditQuery $query,
    ) {
    }

    public function handle(array $args, array $assoc): void
    {
        $format = TableFormat::fromAssoc($assoc);
        if ($format === null || $this->screens->authorize(ScreenRoute::Deposit, $assoc) === null) {
            return;
        }

        $category = trim((string) \WP_CLI\Utils\get_flag_value($assoc, 'category', ''));
        if ($category !== '' && !$this->query->categoryExists($category)) {
            \WP_CLI::error(sprintf('De productcategorie "%s" bestaat niet.', $category));

            return;
        }

        $report = $this->query->report($category);
        if ($report->isEmpty()) {
            \WP_CLI::warning(sprintf(
                'Geen product heeft een statiegeldklasse%s.',
                $category === '' ? '' : sprintf(' of staat in categorie "%s"', $category),
            ));

            return;
        }

        $format->print(array_map($this->row(...), $report->rows), self::COLUMNS);

        if (!$format->isHumanReadable()) {
            return;
        }

        $summary = sprintf('%d product(en) met statiegeld', $report->withDeposit());
        if ($report->classSummary() !== '') {
            $summary .= sprintf(' (%s)', $report->classSummary());
        }

        $missing = $report->countFor(DepositClass::None);
        if ($category !== '') {
            $summary .= sprintf('; %d in categorie "%s" zonder statiegeld', $missing, $category);
        }

        \WP_CLI::log($summary . '.');
    }

    /**
     * @return array<string, int|string>
     */
    private function row(DepositAuditRow $row): array
    {
        $decimals = wc_get_price_decimals();
        $withoutDeposit = $row->priceMinusDeposit();

        return [
            'ID' => $row->productId,
            'name' => $row->name,
            'price' => $row->price,
            'deposit_class' => $row->class->value,
            'deposit' => wc_format_decimal($row->deposit(), $decimals),
            'price_minus_deposit' => $withoutDeposit === null ? '' : wc_format_decimal($withoutDeposit, $decimals),
            'option_groups' => $row->optionGroups,
        ];
    }
}
