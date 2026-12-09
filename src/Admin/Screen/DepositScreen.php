<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Core\Config\OptionsRepository;
use App\Product\DepositAuditQuery;
use App\Product\DepositAuditReport;
use App\Product\DepositAuditRow;
use App\Product\DepositClass;

final class DepositScreen extends AbstractMenuScreen
{
    private const SEPARATOR = ' · ';

    private const MAX_NAME_LENGTH = 36;

    private const MAX_TITLE_TERM = 30;

    private const CATEGORIES = 'categories.';

    private const CATEGORIES_PER_ROW = 2;

    public function __construct(private readonly DepositAuditQuery $query)
    {
    }

    public function route(): ScreenRoute
    {
        return ScreenRoute::Deposit;
    }

    public function build(ScreenRequest $request): Screen
    {
        if ($request->argument === self::CATEGORIES) {
            return $this->categories($request);
        }

        $category = sanitize_title(trim($request->argument));
        $term = $category !== '' ? $this->query->category($category) : null;
        $name = $term !== null ? PlainText::fromHtml($term->name) : $category;
        $title = $category === ''
            ? __('Statiegeld', 'minomarkt')
            : sprintf(__('Statiegeld · %s', 'minomarkt'), PlainText::truncate($name, self::MAX_TITLE_TERM));

        $categoryRow = new ButtonRow([Button::navigate(__('Productcategorieën', 'minomarkt'), $this->route(), self::CATEGORIES)]);
        if ($category !== '' && $term === null) {
            return $this->menu(Icon::Deposit, $title, [new ScreenSection(null, [
                self::emptyLine(sprintf(__('Ik kan de productcategorie “%s” niet vinden.', 'minomarkt'), $category), Icon::Search),
            ])], [$categoryRow], $this->homeRow($this->route()));
        }

        $report = $term !== null ? $this->query->categoryReport($category) : $this->query->report();
        $slice = PageSlice::of($report->rows, $request->page);
        $sections = [new ScreenSection(null, $this->summaryLines($report, $name))];
        if ($slice->items !== []) {
            $sections[] = new ScreenSection(null, array_map(self::line(...), $slice->items));
        }

        return $this->menu(
            Icon::Deposit,
            $title,
            $sections,
            [$categoryRow],
            $this->refreshRow($request, $term !== null ? $this->route() : ScreenRoute::Stock, $category),
            $slice->pagination($this->route(), $category),
        );
    }

    private function categories(ScreenRequest $request): Screen
    {
        $slice = PageSlice::of($this->query->categories(), $request->page, (ScreenEnvelope::MAX_ROWS - 2) * self::CATEGORIES_PER_ROW);
        $rows = [];
        foreach (array_chunk($slice->items, self::CATEGORIES_PER_ROW) as $terms) {
            $rows[] = new ButtonRow(array_map(
                fn (\WP_Term $term): Button => Button::navigate(PlainText::truncate(PlainText::fromHtml($term->name), self::MAX_NAME_LENGTH), $this->route(), $term->slug),
                $terms,
            ));
        }

        return $this->menu(
            Icon::Deposit,
            __('Statiegeld · productcategorieën', 'minomarkt'),
            $rows === [] ? [new ScreenSection(null, [self::emptyLine(__('Er zijn geen productcategorieën.', 'minomarkt'))])] : [],
            $rows,
            $this->refreshRow($request, $this->route(), self::CATEGORIES),
            $slice->pagination($this->route(), self::CATEGORIES),
        );
    }

    /**
     * @return list<ScreenLine>
     */
    private function summaryLines(DepositAuditReport $report, string $categoryName): array
    {
        $lines = [new ScreenLine([
            new TextSpan(__('Statiegeldinstelling: ', 'minomarkt')),
            TextSpan::bold(OptionsRepository::instance()->shopping()->depositMode()->label()),
        ], Icon::Settings)];

        $lines[] = $report->withDeposit() > 0
            ? ScreenLine::text(sprintf(__('%1$d producten met statiegeld. Tarieven: %2$s.', 'minomarkt'), $report->withDeposit(), $report->classSummary()), Icon::Deposit)
            : self::emptyLine(__('Er zijn geen producten met statiegeld in dit overzicht.', 'minomarkt'));

        if ($report->category !== '') {
            $missing = $report->countFor(DepositClass::None);
            $lines[] = ScreenLine::text(
                sprintf(__('%1$d producten in “%2$s” hebben geen statiegeld.', 'minomarkt'), $missing, $categoryName),
                $missing > 0 ? Icon::Warning : Icon::On,
            );
        }

        return $lines;
    }

    private static function line(DepositAuditRow $row): ScreenLine
    {
        $details = [
            $row->hasPrice() ? PlainText::price((float) $row->price) : __('geen prijs', 'minomarkt'),
            $row->class === DepositClass::None
                ? __('geen statiegeld', 'minomarkt')
                : sprintf(__('statiegeld € %s', 'minomarkt'), number_format_i18n($row->deposit(), 2)),
        ];

        return new ScreenLine([
            TextSpan::bold(PlainText::truncate($row->name, self::MAX_NAME_LENGTH)),
            new TextSpan(self::SEPARATOR . implode(self::SEPARATOR, $details)),
        ], $row->class === DepositClass::None ? Icon::Warning : Icon::Deposit);
    }
}
