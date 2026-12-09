<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Actor\AdminRole;
use App\Admin\Audit\AuditLogQuery;
use App\Admin\Audit\AuditLogRecord;
use App\Admin\Audit\AuditOutcome;
use App\ThirdParty\ACF\PostTypes\PostTypeAdminAction;

final class AuditLogScreen extends AbstractMenuScreen
{
    private const SEPARATOR = ' · ';

    private const MAX_SUMMARY_LENGTH = 90;

    /** @var list<AuditOutcome> */
    private const FILTERS = [AuditOutcome::Denied, AuditOutcome::Failure];

    public function __construct(private readonly AuditLogQuery $query)
    {
    }

    public function route(): ScreenRoute
    {
        return ScreenRoute::AuditLog;
    }

    public function minRole(): AdminRole
    {
        return AdminRole::Owner;
    }

    public function touchesPersonalData(): bool
    {
        return true;
    }

    public static function recordLine(AuditLogRecord $record): ScreenLine
    {
        return new ScreenLine([
            TextSpan::bold(PlainText::dateTime($record->occurredAt)),
            new TextSpan(self::SEPARATOR . implode(self::SEPARATOR, [$record->outcome?->label() ?? '?', $record->actor()])),
        ], $record->outcome?->icon() ?? Icon::Warning);
    }

    public static function subjectLine(AuditLogRecord $record): ScreenLine
    {
        $spans = [TextSpan::code($record->subject)];
        $summary = trim((string) preg_replace('/\s+/u', ' ', $record->summary));
        if ($summary !== '') {
            $spans[] = new TextSpan(self::SEPARATOR);
            $spans[] = TextSpan::italic(PlainText::truncate($summary, self::MAX_SUMMARY_LENGTH));
        }

        return new ScreenLine($spans);
    }

    public function build(ScreenRequest $request): Screen
    {
        $outcome = AuditOutcome::fromArgument($request->argument);
        $order = preg_match('/^bestelling\s+#?(\d+)$/i', trim($request->argument), $matches) === 1 ? (int) $matches[1] : null;
        $actor = preg_match('/^medewerker\s+(.+)$/i', trim($request->argument), $matches) === 1 ? mb_substr($matches[1], 0, 60) : '';
        $argument = $order !== null ? 'bestelling ' . $order : ($actor !== '' ? 'medewerker ' . $actor : ($outcome->value ?? ''));
        $page = $this->query->page($request->page, ScreenEnvelope::MAX_ITEMS_PER_PAGE, $outcome, $order, $actor);

        $title = $outcome === null
            ? sprintf(__('Beheerlog · %d acties', 'minomarkt'), $page->total)
            : sprintf(__('Beheerlog · %1$s (%2$d)', 'minomarkt'), $outcome->label(), $page->total);
        if ($order !== null || $actor !== '') {
            $title .= self::SEPARATOR . ($order !== null ? '#' . $order : $actor);
        }

        $lines = [];
        foreach ($page->records as $record) {
            $lines[] = self::recordLine($record);
            $lines[] = self::subjectLine($record);
        }

        if ($lines === []) {
            $lines[] = self::emptyLine($outcome === null
                ? __('Er zijn geen beheeracties gevonden.', 'minomarkt')
                : sprintf(__('Er staan geen acties onder het filter ‘%s’.', 'minomarkt'), $outcome->label()));
        }

        return $this->menu(
            Icon::Log,
            $title,
            [
                new ScreenSection(null, $lines),
                new ScreenSection(null, [new ScreenLine([
                    TextSpan::code('/log bestelling 1652'),
                    new TextSpan(' · '),
                    TextSpan::code('/log medewerker Naam'),
                ])]),
            ],
            [
                new ButtonRow([
                    $argument === '' ? Button::disabled(__('Alles', 'minomarkt')) : Button::navigate(__('Alles', 'minomarkt'), $this->route()),
                    ...array_map(fn (AuditOutcome $filter): Button => $this->filterButton($filter->icon()->label(ucfirst($filter->label())), $filter, $outcome), self::FILTERS),
                ]),
                new ButtonRow([Button::url(Icon::Link->label(__('Volledig log in wp-admin', 'minomarkt')), admin_url('edit.php?post_type=' . PostTypeAdminAction::$postTypeName))]),
            ],
            $this->refreshRow($request, ScreenRoute::Admin, $argument),
            $page->totalPages > 1 ? new Pagination($page->page, $page->totalPages, ScreenRoute::AuditLog, $argument) : null,
            true,
        );
    }

    private function filterButton(string $label, ?AuditOutcome $filter, ?AuditOutcome $active): Button
    {
        return $filter === $active
            ? Button::disabled($label)
            : Button::navigate($label, ScreenRoute::AuditLog, $filter->value ?? '');
    }
}
