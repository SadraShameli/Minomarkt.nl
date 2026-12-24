<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing\Jobs;

use App\Core\Bootable;
use App\Helpers\DatabaseLock;
use App\Helpers\DatabaseLockScope;
use App\Order\Order;
use App\Order\OrderHook;
use App\ThirdParty\Printing\PrintHook;
use App\ThirdParty\Printing\PrintQueue;
use App\ThirdParty\Printing\ReceiptLayout;
use App\ThirdParty\Printing\ReceiptRenderer;

final readonly class PrintDispatcher implements Bootable
{
    public function __construct(public PrintJobStore $jobs, public PrintStationStore $stations, public ReceiptRenderer $receipts)
    {
    }

    public function boot(): void
    {
        add_action(PrintHook::Requested->value, [$this, 'requested'], 10, 2);
        add_action(OrderHook::DELETED->value, [$this, 'forget']);
    }

    public function forget(int $orderId): void
    {
        $this->jobs->deleteForOrder($orderId);
    }

    public function requested(\WC_Order $order, bool $reprint): void
    {
        $settings = PrinterSettings::load($this->stations);
        if ($reprint) {
            foreach ($this->jobs->forOrder($order->get_id()) as $job) {
                if (!$job->status->active()) {
                    continue;
                }
                if ($job->status === PrintJobStatus::Uncertain) {
                    throw new PrintJobConflict(__('Controleer deze onzekere taak en bevestig een herpoging in de Bonprinter.', 'minomarkt'));
                }
                if (($job->status === PrintJobStatus::Held || $job->status === PrintJobStatus::Failed) && $settings->automatic) {
                    $this->activate($job->id, $job->attempt > 0 ? $job->stationId : $settings->stationId, $job->attempt > 0 ? $job->layout : $settings->layout, false, time());
                }

                return;
            }
        }
        $this->request(orderId: $order->get_id(), requestId: $reprint ? wp_generate_uuid4() : self::initialKey($order->get_id()), layout: $settings->layout, stationId: $settings->stationId, ready: $settings->automatic && Order::from($order)->isPaid(), now: time());
    }

    public static function initialKey(int $orderId): string
    {
        return 'initial:' . $orderId;
    }

    public function importLegacy(): void
    {
        foreach (PrintQueue::pending(-1) as $order) {
            if ($this->jobs->forOrder($order->get_id()) === []) {
                $this->request(orderId: $order->get_id(), requestId: self::initialKey($order->get_id()), layout: ReceiptLayout::Thermal, stationId: '', ready: false, now: time());
            }
        }
    }

    public function request(int $orderId, string $requestId, ReceiptLayout $layout, string $stationId, bool $ready, int $now): PrintJob
    {
        return DatabaseLock::run(DatabaseLockScope::PrintOrder, (string) $orderId, function () use ($orderId, $requestId, $layout, $stationId, $ready, $now): PrintJob {
            $existing = $this->jobs->request($requestId);
            if ($existing !== null) {
                if ($existing->orderId !== $orderId || ($requestId !== self::initialKey($orderId) && ($existing->layout !== $layout || $existing->stationId !== $stationId))) {
                    throw new PrintJobConflict(__('Deze aanvraagcode hoort bij een andere printopdracht.', 'minomarkt'));
                }

                return $existing;
            }
            foreach ($this->jobs->forOrder($orderId) as $job) {
                if ($job->status->active()) {
                    throw new PrintJobConflict(__('Deze bestelling heeft al een actieve printtaak.', 'minomarkt'));
                }
            }
            $order = wc_get_order($orderId);
            if (!$order instanceof \WC_Order) {
                throw new PrintJobConflict(__('Bestelling niet gevonden.', 'minomarkt'));
            }
            if ($ready) {
                $this->requireStation($stationId, $layout);
            }
            $state = $ready ? PrintJobStatus::Queued : PrintJobStatus::Held;
            $job = new PrintJob(id: wp_generate_uuid4(), orderId: $orderId, requestId: $requestId, createdAt: $now, layout: $layout, stationId: $stationId, status: $state, updatedAt: $now, history: [new PrintEvent($now, $state, 0, __('Printtaak aangemaakt', 'minomarkt'))]);
            $this->jobs->insert($job);
            PrintQueue::synchronize($order, true, null);

            return $job;
        }, static fn (): never => throw new PrintJobConflict());
    }

    public function activate(string $id, string $stationId, ReceiptLayout $layout, bool $confirmUncertain, int $now): PrintJob
    {
        $this->requireStation($stationId, $layout);

        $job = $this->mutate($id, static function (PrintJob $job) use ($stationId, $layout, $confirmUncertain, $now): void {
            $job->activate($stationId, $layout, $now, $confirmUncertain);
        });
        $this->synchronizeOrder($job->orderId);

        return $job;
    }

    public function cancel(string $id, int $now): PrintJob
    {
        $job = $this->mutate($id, static fn (PrintJob $job) => $job->cancel($now));
        $this->synchronizeOrder($job->orderId);

        return $job;
    }

    public function claim(PrintStation $station, int $now): ?ClaimedReceipt
    {
        $this->expire($now);

        return DatabaseLock::run(DatabaseLockScope::PrintDispatch, 'dispatch', function () use ($station, $now): ?ClaimedReceipt {
            foreach ($this->jobs->leased() as $inFlight) {
                if ($inFlight->stationId === $station->id) {
                    return null;
                }
            }
            $candidate = $this->jobs->next($station->id);
            if ($candidate === null) {
                return null;
            }
            return DatabaseLock::run(DatabaseLockScope::PrintJob, $candidate->id, function () use ($candidate, $station, $now): ?ClaimedReceipt {
                $job = $this->jobs->find($candidate->id) ?? throw new PrintJobConflict();
                if ($job->status !== PrintJobStatus::Queued || $job->layout !== $station->layout) {
                    return null;
                }
                $order = wc_get_order($job->orderId);
                if (!$order instanceof \WC_Order || !PrintEligibility::canSubmit(Order::from($order))) {
                    $job->cancel($now);
                    $this->jobs->save($job);
                    $this->synchronizeOrder($job->orderId);

                    return null;
                }
                $data = $this->receipts->orderData(Order::from($order));
                $hash = $data->digest();
                if ($job->receiptHash !== '' && !hash_equals($job->receiptHash, $hash)) {
                    $job->reject($now);
                    $this->jobs->save($job);

                    return null;
                }
                $token = bin2hex(random_bytes(32));
                $job->claim($token, $hash, $now);
                $this->jobs->save($job);

                return new ClaimedReceipt(
                    id: $job->id,
                    attempt: $job->attempt,
                    layout: $job->layout,
                    leaseToken: $token,
                    leaseUntil: $job->leaseUntil,
                    receiptHash: $job->receiptHash,
                    html: $this->receipts->renderContext($job->layout, $data, autoPrint: false),
                    cssUrl: $this->receipts->stylesheetUrl($job->layout),
                    data: $data,
                );
            }, static fn (): never => throw new PrintJobConflict());
        }, static fn (): null => null);
    }

    public function begin(PrintStation $station, string $id, #[\SensitiveParameter] string $token, int $attempt, int $now): PrintJob
    {
        $job = $this->connectorMutation($station, $id, $token, $attempt, function (PrintJob $job) use ($now): void {
            $order = wc_get_order($job->orderId);
            if (!$order instanceof \WC_Order || !PrintEligibility::canSubmit(Order::from($order))) {
                $job->finish(PrintJobStatus::Failed, __('Bestelling niet beschikbaar voor afdrukken.', 'minomarkt'), '', $now);

                return;
            }
            if (!hash_equals($job->receiptHash, $this->receipts->orderData(Order::from($order))->digest())) {
                $job->reject($now);

                return;
            }
            $job->begin($now);
        });
        if ($job->status !== PrintJobStatus::Submitting) {
            throw new PrintJobConflict($job->message);
        }

        return $job;
    }

    public function heartbeat(PrintStation $station, string $id, #[\SensitiveParameter] string $token, int $attempt, int $now): PrintJob
    {
        return $this->connectorMutation($station, $id, $token, $attempt, static fn (PrintJob $job) => $job->heartbeat($now));
    }

    public function finish(PrintStation $station, string $id, #[\SensitiveParameter] string $token, int $attempt, PrintJobStatus $status, string $message, string $printerJobId, int $now): PrintJob
    {
        $job = $this->connectorMutation($station, $id, $token, $attempt, static fn (PrintJob $job) => $job->finish($status, $message, $printerJobId, $now));
        $this->synchronizeOrder($job->orderId);

        return $job;
    }

    /** @param \Closure(PrintJob): void $change */
    private function connectorMutation(PrintStation $station, string $id, #[\SensitiveParameter] string $token, int $attempt, \Closure $change): PrintJob
    {
        return $this->mutate($id, static function (PrintJob $job) use ($station, $token, $attempt, $change): void {
            if ($job->stationId !== $station->id) {
                throw new PrintJobConflict();
            }
            $job->authorize($token, $attempt);
            $change($job);
        });
    }

    /** @param \Closure(PrintJob): void $change */
    private function mutate(string $id, \Closure $change): PrintJob
    {
        return DatabaseLock::run(DatabaseLockScope::PrintJob, $id, function () use ($id, $change): PrintJob {
            $job = $this->jobs->find($id) ?? throw new PrintJobConflict(__('Printtaak niet gevonden.', 'minomarkt'));
            $change($job);
            $this->jobs->save($job);

            return $job;
        }, static fn (): never => throw new PrintJobConflict());
    }

    public function expire(int $now): void
    {
        foreach ($this->jobs->leased() as $candidate) {
            $this->mutate($candidate->id, static function (PrintJob $job) use ($now): void {
                $job->expire($now);
            });
        }
    }

    private function synchronizeOrder(int $orderId): void
    {
        DatabaseLock::run(DatabaseLockScope::PrintOrder, (string) $orderId, function () use ($orderId): void {
            $order = wc_get_order($orderId);
            if (!$order instanceof \WC_Order) {
                return;
            }
            $pending = false;
            $submittedAt = null;
            foreach ($this->jobs->forOrder($orderId) as $job) {
                $pending = $pending || $job->status->active();
                if ($job->status === PrintJobStatus::Submitted) {
                    $submittedAt = max($submittedAt ?? 0, $job->updatedAt);
                }
            }
            PrintQueue::synchronize($order, $pending, $submittedAt);
        }, static fn (): never => throw new PrintJobConflict());
    }

    public function requireStation(string $id, ReceiptLayout $layout): PrintStation
    {
        $station = $this->stations->find($id);
        if ($station === null || !$station->enabled || $station->layout !== $layout) {
            throw new PrintJobConflict(__('Kies een actief printerstation voor dit bonformaat.', 'minomarkt'));
        }

        return $station;
    }

}
