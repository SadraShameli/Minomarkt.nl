<?php

declare(strict_types=1);

namespace App\ThirdParty\GravityForms;

use App\Core\Config\OptionsRepository;

final readonly class FormEntryQuery
{
    public const DEFAULT_DAYS = 7;

    public const MAX_DAYS = 90;

    private const DATE_FORMAT = 'Y-m-d H:i:s';

    public function page(FormEntryStatus $status, int $days, int $page, FormEntryFilter $filter = FormEntryFilter::All): FormEntryPage
    {
        $formIds = OptionsRepository::instance()->formEntries()->formIds;
        if (!class_exists(\GFAPI::class) || $formIds === []) {
            return new FormEntryPage([], 0, 0);
        }

        $criteria = ['status' => $status->value, 'field_filters' => $filter->fieldFilters()];
        if ($days > 0) {
            $since = current_datetime()->modify(sprintf('-%d days', self::clampDays($days)));
            $criteria['start_date'] = $since->setTimezone(new \DateTimeZone('UTC'))->format(self::DATE_FORMAT);
        }

        $page = max(0, $page);
        $total = 0;
        $entries = \GFAPI::get_entries(
            $formIds,
            $criteria,
            ['key' => 'id', 'direction' => 'DESC', 'is_numeric' => true],
            ['offset' => $page * FormEntryPage::PER_PAGE, 'page_size' => FormEntryPage::PER_PAGE],
            $total,
        );

        if (is_wp_error($entries)) {
            throw new FormEntryQueryFailed($entries);
        }

        if ($total === null) {
            throw new FormEntryQueryFailed(new \WP_Error('missing_entry_count'));
        }

        $lastPage = max(0, (int) ceil($total / FormEntryPage::PER_PAGE) - 1);
        if ($page > $lastPage) {
            return $this->page($status, $days, $lastPage, $filter);
        }

        $forms = [];
        $submissions = [];
        foreach ($entries as $entry) {
            if (!is_array($entry)) {
                continue;
            }

            $formId = (int) rgar($entry, 'form_id');
            $forms[$formId] ??= \GFAPI::get_form($formId);
            $form = $forms[$formId];
            if (is_array($form)) {
                $submissions[] = FormSubmission::fromEntry($entry, $form);
            }
        }

        return new FormEntryPage($submissions, $page, $total);
    }

    public function find(int $entryId): ?FormSubmission
    {
        if ($entryId <= 0 || !class_exists(\GFAPI::class)) {
            return null;
        }

        $entry = \GFAPI::get_entry($entryId);
        if (!is_array($entry)) {
            return null;
        }

        $formId = (int) rgar($entry, 'form_id');
        $form = OptionsRepository::instance()->formEntries()->includes($formId) ? \GFAPI::get_form($formId) : false;

        return is_array($form) ? FormSubmission::fromEntry($entry, $form) : null;
    }

    public static function clampDays(int $days): int
    {
        return max(0, min(self::MAX_DAYS, $days));
    }
}
