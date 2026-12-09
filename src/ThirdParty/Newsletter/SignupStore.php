<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

use App\Core\Database\ManagedTable;

final class SignupStore extends ManagedTable
{
    private const string TABLE = 'mino_newsletter_signups';

    private const string SCHEMA_OPTION = 'mino_newsletter_signup_schema';

    private const int SCHEMA_VERSION = 1;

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
        return new SignupStorageUnavailable();
    }

    protected function createTableSql(): string
    {
        global $wpdb;

        return $wpdb->prepare(
            'CREATE TABLE IF NOT EXISTS %i (
                entry_id bigint unsigned NOT NULL,
                form_id bigint unsigned NOT NULL,
                email_field_id bigint unsigned NOT NULL,
                contact_hash varchar(64) NOT NULL,
                destination varchar(191) NOT NULL,
                state varchar(16) NOT NULL,
                attempts int unsigned NOT NULL,
                next_attempt_at bigint unsigned NOT NULL,
                requested_at bigint unsigned NOT NULL,
                http_status smallint unsigned DEFAULT NULL,
                PRIMARY KEY (entry_id),
                KEY due (state, next_attempt_at),
                KEY contact (contact_hash, state)
            ) ENGINE=InnoDB ' . $wpdb->get_charset_collate(),
            $this->table(),
        );
    }

    public function insert(SignupJob $job): SignupJob
    {
        global $wpdb;

        $this->install();
        $existing = $this->find($job->entryId);
        if ($existing !== null) {
            return $existing;
        }
        if ($wpdb->query($wpdb->prepare(
            'INSERT INTO %i (entry_id, form_id, email_field_id, contact_hash, destination, state, attempts, next_attempt_at, requested_at, http_status) VALUES (%d, %d, %d, %s, %s, %s, %d, %d, %d, NULL)',
            $this->table(),
            $job->entryId,
            $job->formId,
            $job->emailFieldId,
            $job->contactHash,
            $job->destination,
            $job->status->value,
            $job->attempts,
            $job->nextAttemptAt,
            $job->requestedAt,
        )) === false) {
            throw new SignupStorageUnavailable($job->entryId);
        }

        return $job;
    }

    public function find(int $entryId): ?SignupJob
    {
        global $wpdb;

        $this->install();
        $rows = $wpdb->get_results($wpdb->prepare('SELECT * FROM %i WHERE entry_id = %d', $this->table(), $entryId), ARRAY_A);
        if ($wpdb->last_error !== '') {
            throw new SignupStorageUnavailable($entryId);
        }
        $row = is_array($rows) ? ($rows[0] ?? null) : null;

        return is_array($row) ? $this->decode($row) : null;
    }

    public function save(SignupJob $job): void
    {
        global $wpdb;

        $changed = $wpdb->query($wpdb->prepare(
            'UPDATE %i SET contact_hash = %s, destination = %s, state = %s, attempts = %d, next_attempt_at = %d, http_status = NULLIF(%d, 0) WHERE entry_id = %d',
            $this->table(),
            $job->contactHash,
            $job->destination,
            $job->status->value,
            $job->attempts,
            $job->nextAttemptAt,
            $job->httpStatus ?? 0,
            $job->entryId,
        ));
        if ($changed === false || $this->find($job->entryId) != $job) {
            throw new SignupStorageUnavailable($job->entryId);
        }
    }

    /** @return list<int> */
    public function dueIds(int $now, int $limit): array
    {
        global $wpdb;

        $this->install();
        $rows = $wpdb->get_results($wpdb->prepare(
            'SELECT entry_id FROM %i WHERE state IN (%s, %s) AND next_attempt_at <= %d ORDER BY next_attempt_at, entry_id LIMIT %d',
            $this->table(),
            SignupStatus::Pending->value,
            SignupStatus::Processing->value,
            $now,
            $limit,
        ), ARRAY_A);
        if (!is_array($rows) || $wpdb->last_error !== '') {
            throw new SignupStorageUnavailable();
        }

        return array_values(array_map(static fn (array $row): int => (int) $row['entry_id'], $rows));
    }

    public function alreadyAccepted(string $contactHash, string $destination): bool
    {
        global $wpdb;

        $found = $wpdb->get_var($wpdb->prepare('SELECT entry_id FROM %i WHERE contact_hash = %s AND destination = %s AND state = %s LIMIT 1', $this->table(), $contactHash, $destination, SignupStatus::Accepted->value));
        if ($wpdb->last_error !== '') {
            throw new SignupStorageUnavailable();
        }

        return $found !== null;
    }

    public function cancelContact(string $contactHash): int
    {
        global $wpdb;

        $this->install();
        $count = $wpdb->query($wpdb->prepare('UPDATE %i SET state = %s, next_attempt_at = 0, contact_hash = %s WHERE contact_hash = %s', $this->table(), SignupStatus::Cancelled->value, '', $contactHash));
        if ($count === false) {
            throw new SignupStorageUnavailable();
        }

        return $count;
    }


    /** @param array<string, mixed> $row */
    private function decode(array $row): SignupJob
    {
        $state = is_string($row['state'] ?? null) ? SignupStatus::tryFrom($row['state']) : null;
        $entryId = (int) ($row['entry_id'] ?? 0);
        $formId = (int) ($row['form_id'] ?? 0);
        $fieldId = (int) ($row['email_field_id'] ?? 0);
        $attempts = (int) ($row['attempts'] ?? -1);
        $nextAt = (int) ($row['next_attempt_at'] ?? -1);
        $requested = (int) ($row['requested_at'] ?? 0);
        $contactHash = $row['contact_hash'] ?? null;
        $destination = $row['destination'] ?? null;
        if ($state === null || $entryId <= 0 || $formId <= 0 || $fieldId <= 0 || $attempts < 0 || $attempts > SignupJob::MAX_ATTEMPTS || $nextAt < 0 || $requested <= 0 || !is_string($destination) || !is_string($contactHash) || ($state !== SignupStatus::Cancelled && preg_match('/^[a-f0-9]{64}$/D', $contactHash) !== 1)) {
            throw new SignupStorageUnavailable($entryId);
        }

        return new SignupJob(entryId: $entryId, formId: $formId, emailFieldId: $fieldId, contactHash: $contactHash, destination: $destination, status: $state, attempts: $attempts, nextAttemptAt: $nextAt, requestedAt: $requested, httpStatus: isset($row['http_status']) ? (int) $row['http_status'] : null);
    }
}
