<?php

declare(strict_types=1);

namespace App\Forms;

use App\Core\Bootable;
use App\Customer\Privacy\ErasureResult;
use App\Customer\Privacy\PersonalDataField;
use App\Customer\Privacy\PersonalDataItem;
use App\Forms\Admin\FormEntriesPage;

final class FormEntryPrivacy implements Bootable
{
    private const string ID = 'minomarkt-forms';

    private const array PRIVACY_SCREENS = ['export-personal-data', 'erase-personal-data'];

    public function __construct(private readonly FormEntryStore $store = new FormEntryStore())
    {
    }

    public function boot(): void
    {
        add_filter('wp_privacy_personal_data_exporters', [$this, 'registerExporter']);
        add_filter('wp_privacy_personal_data_erasers', [$this, 'registerEraser']);
        add_action('admin_notices', [$this, 'pointToRequestsWithoutEmail']);
    }

    public function pointToRequestsWithoutEmail(): void
    {
        $screen = function_exists('get_current_screen') ? get_current_screen() : null;
        if ($screen === null || !in_array($screen->base, self::PRIVACY_SCREENS, true)) {
            return;
        }

        printf(
            '<div class="notice notice-warning"><p>%s <a href="%s">%s</a></p></div>',
            esc_html__('Aanvragen voor catering hebben geen e-mailadres en staan niet in dit overzicht. Zoek ze op telefoonnummer en verwijder ze daar.', 'minomarkt'),
            esc_url(FormEntriesPage::url()),
            esc_html__('Naar Aanvragen', 'minomarkt'),
        );
    }

    /**
     * @param array<string, mixed> $exporters
     * @return array<string, mixed>
     */
    public function registerExporter(array $exporters): array
    {
        $exporters[self::ID] = ['exporter_friendly_name' => __('Formulierinzendingen', 'minomarkt'), 'callback' => [$this, 'export']];

        return $exporters;
    }

    /**
     * @param array<string, mixed> $erasers
     * @return array<string, mixed>
     */
    public function registerEraser(array $erasers): array
    {
        $erasers[self::ID] = ['eraser_friendly_name' => __('Formulierinzendingen', 'minomarkt'), 'callback' => [$this, 'erase']];

        return $erasers;
    }

    /**
     * @return array{data: list<array{group_id: string, group_label: string, item_id: string, data: list<array{name: string, value: string}>}>, done: bool}
     */
    public function export(string $emailAddress): array
    {
        return [
            'data' => array_map(static fn (FormSubmission $submission): array => new PersonalDataItem(
                self::ID,
                __('Formulierinzendingen', 'minomarkt'),
                self::ID . '-' . $submission->entryId,
                [
                    new PersonalDataField(__('Formulier', 'minomarkt'), $submission->title()),
                    PersonalDataField::date(__('Ingestuurd', 'minomarkt'), $submission->submittedAt->format('Y-m-d H:i:s')),
                    ...array_map(static fn (FormSubmissionField $field): PersonalDataField => new PersonalDataField($field->label(), $field->value), $submission->fields),
                ],
            )->toArray(), $this->store->forEmail($emailAddress)),
            'done' => true,
        ];
    }

    /**
     * @return array{items_removed: bool, items_retained: bool, messages: list<string>, done: bool}
     */
    public function erase(string $emailAddress): array
    {
        $result = ErasureResult::none();
        foreach ($this->store->forEmail($emailAddress) as $submission) {
            $isRemoved = $this->store->apply($submission->entryId, FormEntryOperation::Delete);
            $result = $result->merge(new ErasureResult($isRemoved, !$isRemoved));
        }

        return $result->toArray();
    }
}
