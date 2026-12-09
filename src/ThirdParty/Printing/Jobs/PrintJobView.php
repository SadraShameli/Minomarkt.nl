<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing\Jobs;

use App\Helpers\HtmlText;
use App\Order\Order;
use App\ThirdParty\Printing\PrintAdminPage;
use App\ThirdParty\Printing\ReceiptLayout;

final readonly class PrintJobView
{
    /** @param list<PrintEvent> $history */
    public function __construct(
        public string $id,
        public string $requestId,
        public int $orderId,
        public string $number,
        public string $customer,
        public string $total,
        public string $orderStatus,
        public string $paymentMethod,
        public string $paymentStatus,
        public bool $printable,
        public int $orderedAt,
        public ?int $pickupAt,
        public ?int $pickupEnd,
        public string $editUrl,
        public string $previewUrl,
        public string $browserPrintUrl,
        public ReceiptLayout $layout,
        public string $stationId,
        public PrintJobStatus $status,
        public string $statusLabel,
        public int $attempt,
        public int $createdAt,
        public int $updatedAt,
        public string $message,
        public string $printerJobId,
        public array $history,
    ) {
    }

    public static function build(PrintJob $job): ?self
    {
        $wc = wc_get_order($job->orderId);
        if (!$wc instanceof \WC_Order) {
            return null;
        }
        $order = Order::from($wc);
        $receiptUrl = add_query_arg(['action' => PrintAdminPage::RECEIPT_ACTION, 'id' => $job->orderId, 'layout' => $job->layout->value], admin_url('admin-post.php'));

        return new self(
            id: $job->id,
            requestId: $job->requestId,
            orderId: $job->orderId,
            number: $order->number(),
            customer: $order->customerName(),
            total: HtmlText::plain($order->formattedTotal()),
            orderStatus: $order->statusLabel(),
            paymentMethod: $order->paymentMethodTitle(),
            paymentStatus: $order->paymentStatusLabel(),
            printable: PrintEligibility::canSubmit($order),
            orderedAt: $wc->get_date_created()?->getTimestamp() ?? $job->createdAt,
            pickupAt: $order->slotStart()?->getTimestamp(),
            pickupEnd: $order->slotEnd()?->getTimestamp(),
            editUrl: $wc->get_edit_order_url(),
            previewUrl: add_query_arg('preview', '1', $receiptUrl),
            browserPrintUrl: $receiptUrl,
            layout: $job->layout,
            stationId: $job->stationId,
            status: $job->status,
            statusLabel: $job->status->label(),
            attempt: $job->attempt,
            createdAt: $job->createdAt,
            updatedAt: $job->updatedAt,
            message: $job->message,
            printerJobId: $job->printerJobId,
            history: $job->history,
        );
    }
}
