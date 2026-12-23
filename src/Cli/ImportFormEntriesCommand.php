<?php

declare(strict_types=1);

namespace App\Cli;

use App\Forms\FormControl;
use App\Forms\FormEntryStatus;
use App\Forms\FormEntryStore;
use App\Forms\FormEntryWorkflow;
use App\Forms\FormKind;
use App\Forms\FormSubmission;

final class ImportFormEntriesCommand extends Command
{
    private const string WORKFLOW_KEY = '_mino_form_entry_workflow';

    private const string HANDLED = 'handled';

    protected string $name = 'mino form-entries import';

    protected string $shortDesc = 'Copy the entries of Gravity Forms to the own form entries. Entries that were copied before are skipped.';

    public function __construct(private readonly FormEntryStore $store = new FormEntryStore())
    {
    }

    public function handle(array $args, array $assoc): void
    {
        global $wpdb;

        $rows = $wpdb->get_results($wpdb->prepare('SELECT * FROM %i ORDER BY id', $wpdb->prefix . 'gf_entry'), ARRAY_A);
        if (!is_array($rows) || $wpdb->last_error !== '') {
            \WP_CLI::error('The entries of Gravity Forms could not be read.');

            return;
        }

        $copied = 0;
        $skipped = 0;
        foreach ($rows as $row) {
            $submission = $this->submission($row);
            if ($this->store->find($submission->entryId) !== null) {
                ++$skipped;
                continue;
            }
            $this->store->add($submission);
            ++$copied;
        }

        $this->store->finishImport();
        \WP_CLI::success(sprintf('Copied %d entries, skipped %d that were already there.', $copied, $skipped));
    }

    /**
     * @param array<string, mixed> $row
     */
    private function submission(array $row): FormSubmission
    {
        $kind = FormKind::from((int) $row['form_id']);
        $meta = $this->meta((int) $row['id']);
        $answers = [];
        foreach ($kind->definition()->fields() as $field) {
            $answers[$field->id] = $field->control === FormControl::Consent
                ? wp_strip_all_tags($meta[$field->id . '.2'] ?? '')
                : $meta[(string) $field->id] ?? '';
        }
        $workflow = explode('|', $meta[self::WORKFLOW_KEY] ?? '') + ['', '', ''];

        return new FormSubmission(
            kind: $kind,
            answers: array_filter($answers, static fn (string $answer): bool => $answer !== ''),
            sourceUrl: (string) $row['source_url'],
            submittedAt: new \DateTimeImmutable((string) $row['date_created'], new \DateTimeZone('UTC')),
            updatedAt: new \DateTimeImmutable((string) $row['date_updated'], new \DateTimeZone('UTC')),
            entryId: (int) $row['id'],
            status: FormEntryStatus::from((string) $row['status']),
            isRead: (int) $row['is_read'] === 1,
            workflow: new FormEntryWorkflow($workflow[0] === self::HANDLED, $workflow[2] ?: null, $workflow[1]),
        );
    }

    /**
     * @return array<string, string>
     */
    private function meta(int $entryId): array
    {
        global $wpdb;

        $rows = $wpdb->get_results($wpdb->prepare('SELECT meta_key, meta_value FROM %i WHERE entry_id = %d', $wpdb->prefix . 'gf_entry_meta', $entryId), ARRAY_A);

        return array_map(strval(...), array_column(is_array($rows) ? $rows : [], 'meta_value', 'meta_key'));
    }
}
