<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing\Jobs;

use App\ThirdParty\Printing\ReceiptLayout;

final class PrintJob
{
    public const int LEASE_SECONDS = 120;

    /** @param list<PrintEvent> $history */
    public function __construct(
        public readonly string $id,
        public readonly int $orderId,
        public readonly string $requestId,
        public readonly int $createdAt,
        public private(set) ReceiptLayout $layout,
        public private(set) string $stationId,
        public private(set) PrintJobStatus $status,
        public private(set) int $attempt = 0,
        public private(set) string $leaseHash = '',
        public private(set) int $leaseUntil = 0,
        public private(set) int $updatedAt = 0,
        public private(set) string $receiptHash = '',
        public private(set) string $message = '',
        public private(set) string $printerJobId = '',
        public private(set) array $history = [],
    ) {
    }

    public function activate(string $stationId, ReceiptLayout $layout, int $now, bool $confirmUncertain): void
    {
        if (!in_array($this->status, [PrintJobStatus::Held, PrintJobStatus::Failed, PrintJobStatus::Uncertain], true) || $stationId === '' || ($this->status === PrintJobStatus::Uncertain && !$confirmUncertain)) {
            throw new PrintJobConflict(__('Controleer eerst de printer voordat u een onzekere taak opnieuw verstuurt.', 'minomarkt'));
        }
        if ($this->attempt > 0 && ($layout !== $this->layout || $stationId !== $this->stationId)) {
            throw new PrintJobConflict(__('Een herpoging gebruikt dezelfde printer en hetzelfde bonformaat.', 'minomarkt'));
        }
        $this->stationId = $stationId;
        $this->layout = $layout;
        $this->leaseHash = '';
        $this->leaseUntil = 0;
        $this->printerJobId = '';
        $this->record(PrintJobStatus::Queued, $now, $this->attempt > 0 ? __('Handmatig opnieuw vrijgegeven', 'minomarkt') : __('Vrijgegeven', 'minomarkt'));
    }

    public function reject(int $now): void
    {
        if (!in_array($this->status, [PrintJobStatus::Queued, PrintJobStatus::Claimed], true)) {
            throw new PrintJobConflict();
        }
        $this->leaseUntil = 0;
        $this->record(PrintJobStatus::Failed, $now, __('Bestelling gewijzigd. Annuleer deze taak en maak een nieuwe afdrukopdracht.', 'minomarkt'));
    }

    public function claim(#[\SensitiveParameter] string $token, string $hash, int $now): void
    {
        if ($this->status !== PrintJobStatus::Queued || ($this->receiptHash !== '' && !hash_equals($this->receiptHash, $hash))) {
            throw new PrintJobConflict(__('De bestelling is gewijzigd. Maak een nieuwe printopdracht.', 'minomarkt'));
        }
        $this->receiptHash = $hash;
        $this->attempt++;
        $this->leaseHash = hash('sha256', $token);
        $this->leaseUntil = $now + self::LEASE_SECONDS;
        $this->record(PrintJobStatus::Claimed, $now, __('Connector heeft de taak gereserveerd', 'minomarkt'));
    }

    public function authorize(#[\SensitiveParameter] string $token, int $attempt): void
    {
        if ($this->leaseHash === '' || !hash_equals($this->leaseHash, hash('sha256', $token)) || $this->attempt !== $attempt) {
            throw new PrintJobConflict(__('Deze reservering is niet meer geldig.', 'minomarkt'));
        }
    }

    public function begin(int $now): void
    {
        if ($this->status !== PrintJobStatus::Claimed || $this->leaseUntil <= $now) {
            throw new PrintJobConflict();
        }
        $this->leaseUntil = $now + self::LEASE_SECONDS;
        $this->record(PrintJobStatus::Submitting, $now, __('Verzending naar printer gestart', 'minomarkt'));
    }

    public function heartbeat(int $now): void
    {
        if (!$this->status->leased() || $this->leaseUntil <= $now) {
            throw new PrintJobConflict();
        }
        $this->leaseUntil = $now + self::LEASE_SECONDS;
        $this->updatedAt = $now;
    }

    public function finish(PrintJobStatus $status, string $message, string $printerJobId, int $now): void
    {
        if (!in_array($status, [PrintJobStatus::Submitted, PrintJobStatus::Failed, PrintJobStatus::Uncertain], true)) {
            throw new PrintJobConflict();
        }
        if ($this->status === $status && $this->printerJobId === $printerJobId) {
            return;
        }
        if (!in_array($this->status, [PrintJobStatus::Claimed, PrintJobStatus::Submitting, PrintJobStatus::Uncertain], true) || ($status === PrintJobStatus::Submitted && $this->status === PrintJobStatus::Claimed)) {
            throw new PrintJobConflict();
        }
        $this->leaseUntil = 0;
        $this->printerJobId = $printerJobId;
        $this->record($status, $now, $message);
    }

    public function expire(int $now): bool
    {
        if (!$this->status->leased() || $this->leaseUntil > $now) {
            return false;
        }
        $this->record(
            $this->status === PrintJobStatus::Submitting ? PrintJobStatus::Uncertain : PrintJobStatus::Failed,
            $now,
            __('Connector niet meer bereikbaar. Geen automatische herdruk.', 'minomarkt'),
        );
        $this->leaseUntil = 0;

        return true;
    }

    public function cancel(int $now): void
    {
        if ($this->status->leased() || $this->status === PrintJobStatus::Uncertain || $this->status === PrintJobStatus::Submitted) {
            throw new PrintJobConflict(__('Deze taak kan niet veilig worden geannuleerd.', 'minomarkt'));
        }
        $this->record(PrintJobStatus::Cancelled, $now, __('Geannuleerd', 'minomarkt'));
    }

    private function record(PrintJobStatus $state, int $now, string $message): void
    {
        $this->status = $state;
        $this->updatedAt = $now;
        $this->message = $message;
        $this->history[] = new PrintEvent($now, $state, $this->attempt, $message);
    }
}
