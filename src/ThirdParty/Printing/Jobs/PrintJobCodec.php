<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing\Jobs;

use App\ThirdParty\Printing\ReceiptLayout;

final class PrintJobCodec
{
    public static function encode(PrintJob $job): string
    {
        $json = wp_json_encode($job);

        return is_string($json) ? $json : throw new PrintStorageUnavailable();
    }

    public static function decode(string $json): PrintJob
    {
        $data = json_decode($json, true);
        if (!is_array($data)
            || !is_string($data['id'] ?? null) || !is_int($data['orderId'] ?? null)
            || !is_string($data['requestId'] ?? null) || !is_int($data['createdAt'] ?? null)
            || !is_string($data['layout'] ?? null) || !is_string($data['stationId'] ?? null)
            || !is_string($data['status'] ?? null) || !is_int($data['attempt'] ?? null)
            || !is_string($data['leaseHash'] ?? null) || !is_int($data['leaseUntil'] ?? null)
            || !is_int($data['updatedAt'] ?? null) || !is_string($data['receiptHash'] ?? null)
            || !is_string($data['message'] ?? null) || !is_string($data['printerJobId'] ?? null)
            || !is_array($data['history'] ?? null) || !array_is_list($data['history'])) {
            throw new PrintStorageUnavailable();
        }
        $history = [];
        foreach ($data['history'] as $event) {
            if (!is_array($event) || !is_int($event['at'] ?? null) || !is_string($event['state'] ?? null) || !is_int($event['attempt'] ?? null) || !is_string($event['message'] ?? null)) {
                throw new PrintStorageUnavailable();
            }
            $history[] = new PrintEvent($event['at'], PrintJobStatus::tryFrom($event['state']) ?? throw new PrintStorageUnavailable(), $event['attempt'], $event['message']);
        }

        return new PrintJob(
            id: $data['id'],
            orderId: $data['orderId'],
            requestId: $data['requestId'],
            createdAt: $data['createdAt'],
            layout: ReceiptLayout::tryFrom($data['layout']) ?? throw new PrintStorageUnavailable(),
            stationId: $data['stationId'],
            status: PrintJobStatus::tryFrom($data['status']) ?? throw new PrintStorageUnavailable(),
            attempt: $data['attempt'],
            leaseHash: $data['leaseHash'],
            leaseUntil: $data['leaseUntil'],
            updatedAt: $data['updatedAt'],
            receiptHash: $data['receiptHash'],
            message: $data['message'],
            printerJobId: $data['printerJobId'],
            history: $history,
        );
    }
}
