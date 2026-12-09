<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing\Jobs;

use App\Core\Database\ManagedTable;
use App\ThirdParty\Printing\ReceiptLayout;

final class PrintStationStore extends ManagedTable
{
    protected function tableSuffix(): string
    {
        return 'mino_print_stations';
    }

    protected function schemaOption(): string
    {
        return 'mino_print_stations_schema';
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
            station_id char(36) NOT NULL, name varchar(80) NOT NULL, layout varchar(16) NOT NULL,
            key_hash char(64) NOT NULL, last_seen bigint unsigned NOT NULL DEFAULT 0,
            enabled tinyint unsigned NOT NULL DEFAULT 1, message varchar(191) NOT NULL DEFAULT \'\',
            PRIMARY KEY (station_id)
        ) ENGINE=InnoDB ' . $wpdb->get_charset_collate(), $this->table());
    }

    public function create(string $name, ReceiptLayout $layout, #[\SensitiveParameter] string $key): PrintStation
    {
        global $wpdb;

        $this->install();
        $station = new PrintStation(id: wp_generate_uuid4(), name: $name, layout: $layout, lastSeen: 0, enabled: true, message: '');
        if ($wpdb->query($wpdb->prepare('INSERT INTO %i (station_id, name, layout, key_hash) VALUES (%s, %s, %s, %s)', $this->table(), $station->id, $name, $layout->value, hash('sha256', $key))) !== 1) {
            throw new PrintStorageUnavailable();
        }

        return $station;
    }

    /** @return list<PrintStation> */
    public function all(): array
    {
        global $wpdb;

        $this->install();
        $rows = $wpdb->get_results($wpdb->prepare('SELECT station_id, name, layout, last_seen, enabled, message FROM %i ORDER BY name', $this->table()), ARRAY_A);
        if (!is_array($rows) || $wpdb->last_error !== '') {
            throw new PrintStorageUnavailable();
        }
        $stations = [];
        foreach ($rows as $row) {
            if (!is_array($row) || !is_string($row['station_id'] ?? null) || !is_string($row['name'] ?? null) || !is_string($row['layout'] ?? null) || !is_numeric($row['last_seen'] ?? null) || !is_numeric($row['enabled'] ?? null) || !is_string($row['message'] ?? null)) {
                throw new PrintStorageUnavailable();
            }
            $stations[] = new PrintStation(id: $row['station_id'], name: $row['name'], layout: ReceiptLayout::tryFrom($row['layout']) ?? throw new PrintStorageUnavailable(), lastSeen: (int) $row['last_seen'], enabled: (int) $row['enabled'] === 1, message: $row['message']);
        }

        return $stations;
    }

    public function find(string $id): ?PrintStation
    {
        foreach ($this->all() as $station) {
            if ($station->id === $id) {
                return $station;
            }
        }

        return null;
    }

    public function authenticate(string $id, #[\SensitiveParameter] string $key): ?PrintStation
    {
        global $wpdb;

        $this->install();
        $hash = $wpdb->get_var($wpdb->prepare('SELECT key_hash FROM %i WHERE station_id = %s AND enabled = 1', $this->table(), $id));
        if ($wpdb->last_error !== '') {
            throw new PrintStorageUnavailable();
        }

        return $key !== '' && is_string($hash) && hash_equals($hash, hash('sha256', $key)) ? $this->find($id) : null;
    }

    public function heartbeat(string $id, int $now, string $message): void
    {
        global $wpdb;

        if ($wpdb->query($wpdb->prepare('UPDATE %i SET last_seen = %d, message = %s WHERE station_id = %s AND enabled = 1', $this->table(), $now, $message, $id)) === false) {
            throw new PrintStorageUnavailable();
        }
    }

    public function revoke(string $id): void
    {
        global $wpdb;

        if ($wpdb->query($wpdb->prepare('UPDATE %i SET enabled = 0, key_hash = \'\' WHERE station_id = %s', $this->table(), $id)) === false) {
            throw new PrintStorageUnavailable();
        }
    }
}
