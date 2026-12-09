<?php

declare(strict_types=1);

namespace App\Cli;

use App\Admin\Audit\AuditLogQuery;
use App\Admin\Audit\AuditLogRecord;
use App\Admin\Audit\AuditOutcome;
use App\Admin\Screen\ScreenRoute;

final class AdminAuditCommand extends Command
{
    private const DEFAULT_LIMIT = 20;

    private const LIMIT_FLAG = 'limit';

    private const OUTCOME_FLAG = 'outcome';

    private const TIME_FORMAT = 'Y-m-d H:i:s';

    private const COLUMNS = ['ID', 'time', 'outcome', 'risk', 'via', 'actor_id', 'actor', 'action', 'summary'];

    protected string $name = 'mino admin audit';

    protected string $shortDesc = 'Laatste regels uit het beheerlog, nieuwste eerst. [--limit=20] [--outcome=geweigerd|mislukt|gelukt|geannuleerd|verlopen] --format=table|csv|json. Alleen eigenaar; vereist --user=<login>; wordt gelogd.';

    public function __construct(
        private readonly ScreenPrinter $screens,
        private readonly AuditLogQuery $query,
    ) {
    }

    public function handle(array $args, array $assoc): void
    {
        $limit = (string) \WP_CLI\Utils\get_flag_value($assoc, self::LIMIT_FLAG, (string) self::DEFAULT_LIMIT);
        if (!ctype_digit($limit) || (int) $limit < 1 || (int) $limit > AuditLogQuery::MAX_PER_PAGE) {
            \WP_CLI::error(sprintf('--limit moet een getal van 1 tot %d zijn.', AuditLogQuery::MAX_PER_PAGE));

            return;
        }

        $rawOutcome = trim((string) \WP_CLI\Utils\get_flag_value($assoc, self::OUTCOME_FLAG, ''));
        $outcome = $rawOutcome !== '' ? AuditOutcome::fromArgument($rawOutcome) : null;
        if ($rawOutcome !== '' && $outcome === null) {
            \WP_CLI::error(sprintf(
                'Onbekende --outcome "%s". Kies %s.',
                $rawOutcome,
                implode(', ', array_map(static fn (AuditOutcome $option): string => $option->label(), AuditOutcome::cases())),
            ));

            return;
        }

        $format = TableFormat::fromAssoc($assoc);
        $viewer = $format !== null ? $this->screens->authorize(ScreenRoute::AuditLog, $assoc) : null;
        if ($format === null || $viewer === null) {
            return;
        }

        $page = $this->query->page(0, (int) $limit, $outcome);
        $this->screens->recordView($viewer, sprintf('%d van %d logregels', count($page->records), $page->total), [
            'limit' => $limit,
            'outcome' => $outcome->value ?? '',
        ]);

        if ($page->records === []) {
            \WP_CLI::log('Nog niets gelogd.');

            return;
        }

        $format->print(array_map($this->row(...), $page->records), self::COLUMNS);

        if ($format->isHumanReadable()) {
            \WP_CLI::log(sprintf('%d van %d regels getoond.', count($page->records), $page->total));
        }
    }

    /**
     * @return array<string, int|string>
     */
    private function row(AuditLogRecord $record): array
    {
        return [
            'ID' => $record->id,
            'time' => (string) wp_date(self::TIME_FORMAT, $record->occurredAt->getTimestamp()),
            'outcome' => $record->outcome?->label() ?? '',
            'risk' => $record->risk->value ?? '',
            'via' => $record->via(),
            'actor_id' => $record->externalId,
            'actor' => $record->displayName,
            'action' => $record->subject,
            'summary' => $record->summary,
        ];
    }
}
