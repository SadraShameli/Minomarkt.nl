<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

use App\Core\Database\ManagedTable;

final class OptionAllocationStore extends ManagedTable
{
    private const string TABLE = 'mino_option_allocations';

    private const string SCHEMA_OPTION = 'mino_option_allocation_schema';

    private const int SCHEMA_VERSION = 1;

    private bool $transactional = false;

    private bool $inTransaction = false;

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
        return new OptionInventoryStorageUnavailable();
    }

    protected function createTableSql(): string
    {
        global $wpdb;

        return $wpdb->prepare(
            'CREATE TABLE IF NOT EXISTS %i (
                id bigint unsigned NOT NULL AUTO_INCREMENT,
                order_id bigint unsigned NOT NULL,
                item_id bigint unsigned NOT NULL,
                product_id bigint unsigned NOT NULL,
                group_id bigint unsigned NOT NULL,
                option_slug text NOT NULL,
                slug_hash char(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
                quantity int unsigned NOT NULL,
                consumed int unsigned NOT NULL,
                restored int unsigned NOT NULL,
                voided int unsigned NOT NULL,
                state varchar(16) NOT NULL,
                hold_until datetime NOT NULL,
                refund_refs longtext NOT NULL,
                PRIMARY KEY (id),
                UNIQUE KEY allocation (order_id, item_id, group_id, slug_hash),
                KEY held (product_id, group_id, slug_hash, state, hold_until),
                KEY order_state (order_id, state)
            ) ENGINE=InnoDB ' . $wpdb->get_charset_collate(),
            $this->table(),
        );
    }

    /**
     * @template T
     * @param \Closure(): T $work
     * @return T
     */
    public function atomic(\Closure $work): mixed
    {
        global $wpdb;

        $this->install();
        $this->requireTransactionalTables();
        if ($this->inTransaction || $wpdb->query('START TRANSACTION') === false) {
            throw new OptionInventoryStorageUnavailable();
        }
        $this->inTransaction = true;
        try {
            $result = $work();
            if ($wpdb->query('COMMIT') === false) {
                throw new OptionInventoryStorageUnavailable();
            }

            return $result;
        } catch (\Throwable $error) {
            if ($wpdb->query('ROLLBACK') === false) {
                error_log('[Mino OptionInventory] Inventory rollback could not be confirmed.');
            }

            throw $error;
        } finally {
            $this->inTransaction = false;
        }
    }

    /** @return list<OptionAllocation> */
    public function forOrder(int $orderId): array
    {
        global $wpdb;

        $this->install();
        $rows = $wpdb->get_results($wpdb->prepare('SELECT * FROM %i WHERE order_id = %d ORDER BY id', $this->table(), $orderId), ARRAY_A);
        if (!is_array($rows) || $wpdb->last_error !== '') {
            throw new OptionInventoryStorageUnavailable();
        }
        $allocations = [];
        foreach ($rows as $row) {
            $allocations[] = $this->decode($row);
        }

        return $allocations;
    }

    /** @return list<int> */
    public function recoveryOrderIds(int $after, int $limit): array
    {
        global $wpdb;

        $this->install();
        $rows = $wpdb->get_results($wpdb->prepare('SELECT DISTINCT order_id FROM %i WHERE state IN (%s, %s) AND order_id > %d ORDER BY order_id LIMIT %d', $this->table(), OptionAllocationState::Reserved->value, OptionAllocationState::Committed->value, $after, $limit), ARRAY_A);
        if (!is_array($rows) || $wpdb->last_error !== '') {
            throw new OptionInventoryStorageUnavailable();
        }

        return array_values(array_map(static fn (array $row): int => (int) $row['order_id'], $rows));
    }

    public function heldQuantity(OptionStockKey $key, int $excludeOrder, string $now): int
    {
        global $wpdb;

        $this->install();
        $quantity = $wpdb->get_var($wpdb->prepare(
            'SELECT COALESCE(SUM(quantity - voided), 0) FROM %i WHERE product_id = %d AND group_id = %d AND slug_hash = %s AND ((state = %s AND hold_until > %s) OR state = %s) AND order_id <> %d',
            $this->table(),
            $key->productId,
            $key->groupId,
            $key->slugHash(),
            OptionAllocationState::Reserved->value,
            $now,
            OptionAllocationState::Committed->value,
            $excludeOrder,
        ));
        if ($wpdb->last_error !== '' || !is_numeric($quantity)) {
            throw new OptionInventoryStorageUnavailable();
        }

        return (int) $quantity;
    }

    public function save(OptionAllocation $allocation): OptionAllocation
    {
        global $wpdb;

        $refunds = wp_json_encode($allocation->refunds);
        if (!is_string($refunds)) {
            throw new OptionInventoryStorageUnavailable();
        }
        if ($allocation->id === 0) {
            $result = $wpdb->query($wpdb->prepare(
                'INSERT INTO %i (order_id, item_id, product_id, group_id, option_slug, slug_hash, quantity, consumed, restored, voided, state, hold_until, refund_refs) VALUES (%d, %d, %d, %d, %s, %s, %d, %d, %d, %d, %s, %s, %s)',
                $this->table(),
                $allocation->orderId,
                $allocation->itemId,
                $allocation->key->productId,
                $allocation->key->groupId,
                $allocation->key->slug,
                $allocation->key->slugHash(),
                $allocation->quantity,
                $allocation->consumed,
                $allocation->restored,
                $allocation->voided,
                $allocation->state->value,
                $allocation->holdUntil,
                $refunds,
            ));
            if ($result === false || $wpdb->insert_id <= 0) {
                throw new OptionInventoryStorageUnavailable();
            }

            $created = $allocation->persistedAs((int) $wpdb->insert_id);
            $this->verifySaved($created);

            return $created;
        }
        $result = $wpdb->query($wpdb->prepare(
            'UPDATE %i SET quantity = %d, consumed = %d, restored = %d, voided = %d, state = %s, hold_until = %s, refund_refs = %s WHERE id = %d',
            $this->table(),
            $allocation->quantity,
            $allocation->consumed,
            $allocation->restored,
            $allocation->voided,
            $allocation->state->value,
            $allocation->holdUntil,
            $refunds,
            $allocation->id,
        ));
        if ($result === false) {
            throw new OptionInventoryStorageUnavailable();
        }
        $this->verifySaved($allocation);

        return $allocation;
    }

    private function verifySaved(OptionAllocation $allocation): void
    {
        global $wpdb;

        $rows = $wpdb->get_results($wpdb->prepare('SELECT * FROM %i WHERE id = %d', $this->table(), $allocation->id), ARRAY_A);
        $row = is_array($rows) ? ($rows[0] ?? null) : null;
        if ($wpdb->last_error !== '' || !is_array($row) || $this->decode($row) != $allocation) {
            throw new OptionInventoryStorageUnavailable();
        }
    }

    private function requireTransactionalTables(): void
    {
        if ($this->transactional) {
            return;
        }
        global $wpdb;

        $rows = $wpdb->get_results($wpdb->prepare('SELECT ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (%s, %s)', $this->table(), $wpdb->postmeta), ARRAY_A);
        if (!is_array($rows) || count($rows) !== 2) {
            throw new OptionInventoryStorageUnavailable();
        }
        foreach ($rows as $row) {
            if (strtoupper((string) ($row['ENGINE'] ?? '')) !== 'INNODB') {
                throw new OptionInventoryStorageUnavailable();
            }
        }
        $this->transactional = true;
    }


    /** @param array<string, mixed> $row */
    private function decode(array $row): OptionAllocation
    {
        $state = is_string($row['state'] ?? null) ? OptionAllocationState::tryFrom($row['state']) : null;
        $slug = $row['option_slug'] ?? null;
        $id = (int) ($row['id'] ?? 0);
        $orderId = (int) ($row['order_id'] ?? 0);
        $itemId = (int) ($row['item_id'] ?? 0);
        $quantity = (int) ($row['quantity'] ?? 0);
        $consumed = (int) ($row['consumed'] ?? -1);
        $restored = (int) ($row['restored'] ?? -1);
        $voided = (int) ($row['voided'] ?? -1);
        $until = $row['hold_until'] ?? null;
        $rawRefunds = $row['refund_refs'] ?? null;
        $refunds = is_string($rawRefunds) ? json_decode($rawRefunds, true, 4) : null;
        if ($state === null || !is_string($slug) || $id <= 0 || $orderId <= 0 || $itemId <= 0 || $quantity <= 0 || $voided < 0 || $voided > $quantity || $consumed < 0 || $consumed > $quantity - $voided || $restored < 0 || $restored > $consumed || !is_string($until) || !is_array($refunds)) {
            throw new OptionInventoryStorageUnavailable();
        }
        $key = new OptionStockKey((int) ($row['product_id'] ?? 0), (int) ($row['group_id'] ?? 0), $slug);
        if (($row['slug_hash'] ?? '') !== $key->slugHash()) {
            throw new OptionInventoryStorageUnavailable();
        }
        $validatedRefunds = [];
        foreach ($refunds as $refundId => $amount) {
            if (!is_int($refundId) || $refundId <= 0 || !is_int($amount) || $amount <= 0) {
                throw new OptionInventoryStorageUnavailable();
            }
            $validatedRefunds[$refundId] = $amount;
        }

        return new OptionAllocation(id: $id, orderId: $orderId, itemId: $itemId, key: $key, quantity: $quantity, consumed: $consumed, restored: $restored, state: $state, holdUntil: $until, refunds: $validatedRefunds, voided: $voided);
    }
}
