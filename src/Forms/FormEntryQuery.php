<?php

declare(strict_types=1);

namespace App\Forms;

use App\Core\Config\OptionsRepository;

final readonly class FormEntryQuery
{
    public const DEFAULT_DAYS = 7;

    public const MAX_DAYS = 90;

    public function __construct(public FormEntryStore $store = new FormEntryStore())
    {
    }

    public function page(FormEntryStatus $status, int $days, int $page, FormEntryFilter $filter = FormEntryFilter::All): FormEntryPage
    {
        $days = self::clampDays($days);

        return $this->store->page(new FormEntryCriteria(
            kinds: OptionsRepository::instance()->formEntries()->kinds,
            status: $status,
            filter: $filter,
            since: $days > 0 ? current_datetime()->modify(sprintf('-%d days', $days)) : null,
            page: $page,
        ));
    }

    public function find(int $entryId): ?FormSubmission
    {
        $submission = $entryId > 0 ? $this->store->find($entryId) : null;

        return $submission !== null && OptionsRepository::instance()->formEntries()->includes($submission->kind) ? $submission : null;
    }

    public static function clampDays(int $days): int
    {
        return max(0, min(self::MAX_DAYS, $days));
    }
}
