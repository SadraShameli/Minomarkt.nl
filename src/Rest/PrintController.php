<?php

declare(strict_types=1);

namespace App\Rest;

use App\ThirdParty\Printing\Jobs\PrintJobConflict;
use App\ThirdParty\Printing\Jobs\PrintStorageUnavailable;

abstract class PrintController extends BaseController
{
    /**
     * @template T of object
     * @param \Closure(): T $action
     */
    protected function respond(\Closure $action): \WP_REST_Response|\WP_Error
    {
        try {
            $response = new \WP_REST_Response($action());
            $response->header('Cache-Control', 'no-store, private');

            return $response;
        } catch (PrintJobConflict $exception) {
            return $this->error('print_conflict', $exception->getMessage(), 409);
        } catch (PrintStorageUnavailable $exception) {
            return $this->error('print_storage_unavailable', $exception->getMessage(), 503);
        }
    }
}
