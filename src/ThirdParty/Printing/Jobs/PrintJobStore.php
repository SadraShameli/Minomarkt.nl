<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing\Jobs;

use App\Core\Database\ManagedTable;

final class PrintJobStore extends ManagedTable
{
    protected function tableSuffix(): string
    {
        return 'mino_print_jobs';
    }

    protected function schemaOption(): string
    {
        return 'mino_print_jobs_schema';
    }

    protected function schemaVersion(): int
    {
        return 1;
    }

    protected function storageFailure(): \RuntimeException
    {
        return new PrintStorageUnavailable();
    }

    protected function createTableSql(): string
    {
        global $wpdb;

        return $wpdb->prepare('CREATE TABLE IF NOT EXISTS %i (
            job_id char(36) NOT NULL, order_id bigint unsigned NOT NULL, request_id varchar(80) NOT NULL,
            station_id char(36) NOT NULL, state varchar(16) NOT NULL, created_at bigint unsigned NOT NULL,
            updated_at bigint unsigned NOT NULL, document longtext NOT NULL,
            PRIMARY KEY (job_id), UNIQUE KEY request_id (request_id), KEY dispatch (station_id, state, created_at),
            KEY order_jobs (order_id, created_at)
        ) ENGINE=InnoDB ' . $wpdb->get_charset_collate(), $this->table());
    }

    public function find(string $id): ?PrintJob
    {
        return $this->one(PrintJobIdentity::Job, $id);
    }

    public function request(string $id): ?PrintJob
    {
        return $this->one(PrintJobIdentity::Request, $id);
    }

    private function one(PrintJobIdentity $identity, string $value): ?PrintJob
    {
        global $wpdb;

        $this->install();
        $json = $wpdb->get_var($wpdb->prepare('SELECT document FROM %i WHERE %i = %s', $this->table(), $identity->value, $value));
        if ($wpdb->last_error !== '') {
            throw new PrintStorageUnavailable();
        }

        return is_string($json) ? PrintJobCodec::decode($json) : null;
    }

    public function insert(PrintJob $job): void
    {
        global $wpdb;

        $this->install();
        if ($wpdb->query($wpdb->prepare(
            'INSERT INTO %i (job_id, order_id, request_id, station_id, state, created_at, updated_at, document) VALUES (%s, %d, %s, %s, %s, %d, %d, %s)',
            $this->table(),
            $job->id,
            $job->orderId,
            $job->requestId,
            $job->stationId,
            $job->status->value,
            $job->createdAt,
            $job->updatedAt,
            PrintJobCodec::encode($job),
        )) !== 1) {
            throw new PrintStorageUnavailable();
        }
    }

    public function save(PrintJob $job): void
    {
        global $wpdb;

        if ($wpdb->query($wpdb->prepare(
            'UPDATE %i SET station_id = %s, state = %s, updated_at = %d, document = %s WHERE job_id = %s',
            $this->table(),
            $job->stationId,
            $job->status->value,
            $job->updatedAt,
            PrintJobCodec::encode($job),
            $job->id,
        )) === false || $this->find($job->id) != $job) {
            throw new PrintStorageUnavailable();
        }
    }

    /** @return list<PrintJob> */
    public function forBoard(int $historyLimit = 100): array
    {
        global $wpdb;

        $this->install();
        $active = $this->documents($wpdb->prepare('SELECT document FROM %i WHERE state NOT IN (%s, %s) ORDER BY created_at, job_id', $this->table(), PrintJobStatus::Submitted->value, PrintJobStatus::Cancelled->value));
        $history = $this->documents($wpdb->prepare('SELECT document FROM %i WHERE state IN (%s, %s) ORDER BY updated_at DESC, job_id DESC LIMIT %d', $this->table(), PrintJobStatus::Submitted->value, PrintJobStatus::Cancelled->value, $historyLimit));

        return array_merge($active, $history);
    }

    /** @return list<PrintJob> */
    public function forOrder(int $orderId): array
    {
        global $wpdb;

        $this->install();
        return $this->documents($wpdb->prepare('SELECT document FROM %i WHERE order_id = %d ORDER BY created_at DESC, job_id DESC', $this->table(), $orderId));
    }

    /** @return list<PrintJob> */
    public function leased(): array
    {
        global $wpdb;

        $this->install();
        return $this->documents($wpdb->prepare('SELECT document FROM %i WHERE state IN (%s, %s)', $this->table(), PrintJobStatus::Claimed->value, PrintJobStatus::Submitting->value));
    }

    /** @return list<int> */
    public function waitingOrderIds(): array
    {
        global $wpdb;

        $this->install();
        $ids = $wpdb->get_col($wpdb->prepare('SELECT DISTINCT order_id FROM %i WHERE state NOT IN (%s, %s)', $this->table(), PrintJobStatus::Submitted->value, PrintJobStatus::Cancelled->value));
        if ($wpdb->last_error !== '') {
            throw new PrintStorageUnavailable();
        }

        return array_map(intval(...), array_values($ids));
    }

    public function deleteForOrder(int $orderId): void
    {
        global $wpdb;

        $this->install();
        if ($wpdb->query($wpdb->prepare('DELETE FROM %i WHERE order_id = %d', $this->table(), $orderId)) === false) {
            throw new PrintStorageUnavailable();
        }
    }

    public function next(string $stationId): ?PrintJob
    {
        global $wpdb;

        $this->install();
        $json = $wpdb->get_var($wpdb->prepare('SELECT document FROM %i WHERE station_id = %s AND state = %s ORDER BY created_at, job_id LIMIT 1', $this->table(), $stationId, PrintJobStatus::Queued->value));
        if ($wpdb->last_error !== '') {
            throw new PrintStorageUnavailable();
        }

        return is_string($json) ? PrintJobCodec::decode($json) : null;
    }
    /** @return list<PrintJob> */
    private function documents(string $sql): array
    {
        global $wpdb;

        $documents = $wpdb->get_col($sql);
        if ($wpdb->last_error !== '' || !is_array($documents)) {
            throw new PrintStorageUnavailable();
        }

        return array_map(static fn ($json): PrintJob => is_string($json) ? PrintJobCodec::decode($json) : throw new PrintStorageUnavailable(), array_values($documents));
    }

}
