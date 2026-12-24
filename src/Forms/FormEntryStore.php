<?php

declare(strict_types=1);

namespace App\Forms;

use App\Core\Database\ManagedTable;

final class FormEntryStore extends ManagedTable
{
    private const string TABLE = 'mino_form_entries';

    private const string SCHEMA_OPTION = 'mino_form_entries_schema';

    private const int SCHEMA_VERSION = 1;

    private const int FIRST_ID = 1000;

    private const string IMPORTED_OPTION = 'mino_form_entries_imported';

    private const string DATE_FORMAT = 'Y-m-d H:i:s';

    public function add(FormSubmission $submission): FormSubmission
    {
        global $wpdb;

        $this->install();
        $inserted = $wpdb->insert($this->table(), [
            ...($submission->entryId > 0 ? ['id' => $submission->entryId] : []),
            'form_id' => $submission->kind->value,
            'status' => $submission->status->value,
            'is_read' => (int) $submission->isRead,
            'is_handled' => (int) $submission->workflow->handled,
            'assignee' => $submission->workflow->assignee ?? '',
            'revision' => $submission->workflow->revision,
            'email' => $submission->replyTo ?? '',
            'answers' => self::encode($submission->answers),
            'source_url' => $submission->sourceUrl,
            'submitted_at' => self::utc($submission->submittedAt),
            'updated_at' => self::utc($submission->updatedAt),
        ]);
        $entry = $inserted === 1 ? $this->find((int) $wpdb->insert_id) : null;

        return $entry ?? throw new FormEntryStorageUnavailable('insert');
    }

    public function find(int $entryId): ?FormSubmission
    {
        global $wpdb;

        $this->install();
        $row = $wpdb->get_row($wpdb->prepare('SELECT * FROM %i WHERE id = %d', $this->table(), $entryId), ARRAY_A);
        $this->guard();

        return is_array($row) ? self::submission($row) : null;
    }

    public function isAwaitingImport(int $entryId): bool
    {
        return $entryId < self::FIRST_ID && get_option(self::IMPORTED_OPTION) === false;
    }

    public function finishImport(): void
    {
        update_option(self::IMPORTED_OPTION, time(), false);
    }

    public function page(FormEntryCriteria $criteria): FormEntryPage
    {
        global $wpdb;

        if ($criteria->kinds === []) {
            return new FormEntryPage([], 0, 0, $criteria->perPage);
        }

        $total = $this->count($criteria);
        $where = $this->where($criteria);

        $page = max(0, min($criteria->page, (int) ceil($total / $criteria->perPage) - 1));
        $rows = $wpdb->get_results(
            $wpdb->prepare('SELECT * FROM %i', $this->table()) . $where
                . $wpdb->prepare(' ORDER BY id DESC LIMIT %d OFFSET %d', $criteria->perPage, $page * $criteria->perPage),
            ARRAY_A,
        );
        $this->guard();

        return new FormEntryPage(self::submissions($rows), $page, $total, $criteria->perPage);
    }

    public function count(FormEntryCriteria $criteria): int
    {
        global $wpdb;

        $this->install();
        $total = (int) $wpdb->get_var($wpdb->prepare('SELECT COUNT(*) FROM %i', $this->table()) . $this->where($criteria));
        $this->guard();

        return $total;
    }

    /**
     * @return list<FormSubmission>
     */
    public function forEmail(string $email): array
    {
        global $wpdb;

        $this->install();
        $rows = $wpdb->get_results($wpdb->prepare('SELECT * FROM %i WHERE email = %s ORDER BY id', $this->table(), $email), ARRAY_A);
        $this->guard();

        return self::submissions($rows);
    }

    /**
     * @return list<FormSubmission>
     */
    public function since(FormKind $kind, \DateTimeImmutable $moment): array
    {
        global $wpdb;

        $this->install();
        $rows = $wpdb->get_results($wpdb->prepare('SELECT * FROM %i WHERE form_id = %d AND submitted_at >= %s ORDER BY id', $this->table(), $kind->value, self::utc($moment)), ARRAY_A);
        $this->guard();

        return self::submissions($rows);
    }

    public function apply(int $entryId, FormEntryOperation $operation): bool
    {
        global $wpdb;

        $this->install();
        if ($operation === FormEntryOperation::Delete) {
            return $wpdb->delete($this->table(), ['id' => $entryId]) === 1;
        }

        return $this->update($entryId, [$operation->column() => $operation->value()]);
    }

    public function saveWorkflow(int $entryId, FormEntryWorkflow $workflow): bool
    {
        return $this->update($entryId, [
            'is_handled' => (int) $workflow->handled,
            'assignee' => $workflow->assignee ?? '',
            'revision' => $workflow->revision,
        ]);
    }

    protected function tableSuffix(): string
    {
        return self::TABLE;
    }

    protected function schemaOption(): string
    {
        return self::SCHEMA_OPTION;
    }

    protected function schemaVersion(): int
    {
        return self::SCHEMA_VERSION;
    }

    protected function storageFailure(): \RuntimeException
    {
        return new FormEntryStorageUnavailable('schema');
    }

    protected function createTableSql(): string
    {
        global $wpdb;

        return $wpdb->prepare(
            'CREATE TABLE IF NOT EXISTS %i (
                id bigint unsigned NOT NULL AUTO_INCREMENT,
                form_id smallint unsigned NOT NULL,
                status varchar(16) NOT NULL,
                is_read tinyint unsigned NOT NULL,
                is_handled tinyint unsigned NOT NULL,
                assignee varchar(64) NOT NULL,
                revision varchar(36) NOT NULL,
                email varchar(191) NOT NULL,
                answers longtext NOT NULL,
                source_url text NOT NULL,
                submitted_at datetime NOT NULL,
                updated_at datetime NOT NULL,
                PRIMARY KEY (id),
                KEY form_status (form_id, status),
                KEY email (email)
            ) ENGINE=InnoDB AUTO_INCREMENT=%d ' . $wpdb->get_charset_collate(),
            $this->table(),
            self::FIRST_ID,
        );
    }

    /**
     * @param array<string, int|string> $values
     */
    private function update(int $entryId, array $values): bool
    {
        global $wpdb;

        $this->install();

        return $wpdb->update($this->table(), [...$values, 'updated_at' => self::utc(current_datetime())], ['id' => $entryId]) === 1;
    }

    private function where(FormEntryCriteria $criteria): string
    {
        global $wpdb;

        $kinds = array_map(static fn (FormKind $kind): int => $kind->value, $criteria->kinds);
        $parts = [
            'form_id IN (' . implode(',', $kinds) . ')',
            $wpdb->prepare('status = %s', $criteria->status->value),
        ];
        $column = $criteria->filter->column();
        if ($column !== null) {
            $parts[] = $wpdb->prepare('%i = %d', $column, $criteria->filter->value());
        }
        if ($criteria->since !== null) {
            $parts[] = $wpdb->prepare('submitted_at >= %s', self::utc($criteria->since));
        }
        if ($criteria->search !== '') {
            $needle = '%' . $wpdb->esc_like($criteria->search) . '%';
            $parts[] = $wpdb->prepare('(answers LIKE %s OR id = %d)', $needle, (int) $criteria->search);
        }

        return ' WHERE ' . implode(' AND ', $parts);
    }

    private function guard(): void
    {
        global $wpdb;

        if ($wpdb->last_error !== '') {
            throw new FormEntryStorageUnavailable('query');
        }
    }

    /**
     * @return list<FormSubmission>
     */
    private static function submissions(mixed $rows): array
    {
        return array_values(array_map(self::submission(...), array_filter(is_array($rows) ? $rows : [], is_array(...))));
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function submission(array $row): FormSubmission
    {
        try {
            return FormSubmission::fromRow($row);
        } catch (\JsonException|\ValueError|\DateMalformedStringException) {
            throw new FormEntryStorageUnavailable(sprintf('row %s', $row['id'] ?? ''));
        }
    }

    /**
     * @param array<int, string> $answers
     */
    private static function encode(array $answers): string
    {
        return json_encode((object) $answers, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    }

    private static function utc(\DateTimeImmutable $moment): string
    {
        return $moment->setTimezone(new \DateTimeZone('UTC'))->format(self::DATE_FORMAT);
    }
}
