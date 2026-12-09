<?php

declare(strict_types=1);

namespace App\Rest;

use App\Core\EnvironmentType;
use App\ThirdParty\Printing\Jobs\PrintConnectorRoute;
use App\ThirdParty\Printing\Jobs\PrintDispatcher;
use App\ThirdParty\Printing\Jobs\PrintInput;
use App\ThirdParty\Printing\Jobs\PrintJobConflict;
use App\ThirdParty\Printing\Jobs\PrintJobStatus;
use App\ThirdParty\Printing\Jobs\PrintStation;
use App\ThirdParty\Printing\Jobs\PrintAcknowledgement;
use App\ThirdParty\Printing\Jobs\PrintClaim;
use App\ThirdParty\Printing\Jobs\PrintStorageUnavailable;

final class PrintConnectorController extends PrintController
{
    public const string KEY_HEADER = 'X-Mino-Print-Key';

    public const string STATION_HEADER = 'X-Mino-Print-Station';

    public function __construct(private readonly PrintDispatcher $dispatcher)
    {
    }

    public function registerRoutes(): void
    {
        foreach (PrintConnectorRoute::cases() as $route) {
            $this->route('print/connector/' . $route->value, ['methods' => 'POST', 'permission_callback' => [$this, 'requireStation'], 'callback' => [$this, $route->value]]);
        }
    }

    public function requireStation(\WP_REST_Request $request): bool|\WP_Error
    {
        if (!is_ssl() && EnvironmentType::current() === EnvironmentType::Production) {
            return $this->error('print_https_required', __('HTTPS is verplicht.', 'minomarkt'), 403);
        }
        try {
            return $this->dispatcher->stations->authenticate($request->get_header(self::STATION_HEADER) ?? '', $request->get_header(self::KEY_HEADER) ?? '') !== null;
        } catch (PrintStorageUnavailable $exception) {
            return $this->error('print_storage_unavailable', $exception->getMessage(), 503);
        }
    }

    private function station(\WP_REST_Request $request): PrintStation
    {
        return $this->dispatcher->stations->authenticate($request->get_header(self::STATION_HEADER) ?? '', $request->get_header(self::KEY_HEADER) ?? '') ?? throw new PrintJobConflict(__('Printerstation niet gekoppeld.', 'minomarkt'));
    }

    public function claim(\WP_REST_Request $request): \WP_REST_Response|\WP_Error
    {
        return $this->respond(function () use ($request): PrintClaim {
            $station = $this->station($request);
            $this->dispatcher->stations->heartbeat($station->id, time(), '');
            return new PrintClaim($this->dispatcher->claim($station, time()));
        });
    }

    public function heartbeat(\WP_REST_Request $request): \WP_REST_Response|\WP_Error
    {
        return $this->respond(function () use ($request): PrintAcknowledgement {
            $station = $this->station($request);
            $message = $request->get_param('message');
            if (!is_string($message) || strlen($message) > 191) {
                throw new PrintJobConflict(__('Ongeldige printerstatus.', 'minomarkt'));
            }
            $this->dispatcher->stations->heartbeat($station->id, time(), sanitize_text_field($message));
            if ($request->get_param('jobId') !== null) {
                $this->dispatcher->heartbeat($station, PrintInput::uuid($request, 'jobId'), PrintInput::text($request, 'leaseToken', 64), PrintInput::integer($request, 'attempt'), time());
            }

            return new PrintAcknowledgement();
        });
    }

    public function begin(\WP_REST_Request $request): \WP_REST_Response|\WP_Error
    {
        return $this->respond(function () use ($request): PrintAcknowledgement {
            $this->dispatcher->begin($this->station($request), PrintInput::uuid($request, 'jobId'), PrintInput::text($request, 'leaseToken', 64), PrintInput::integer($request, 'attempt'), time());

            return new PrintAcknowledgement();
        });
    }

    public function result(\WP_REST_Request $request): \WP_REST_Response|\WP_Error
    {
        return $this->respond(function () use ($request): PrintAcknowledgement {
            $status = PrintJobStatus::tryFrom(PrintInput::text($request, 'status', 16)) ?? throw new PrintJobConflict(__('Ongeldige taakstatus.', 'minomarkt'));
            $this->dispatcher->finish(station: $this->station($request), id: PrintInput::uuid($request, 'jobId'), token: PrintInput::text($request, 'leaseToken', 64), attempt: PrintInput::integer($request, 'attempt'), status: $status, message: PrintInput::text($request, 'message'), printerJobId: PrintInput::text($request, 'printerJobId'), now: time());

            return new PrintAcknowledgement();
        });
    }
}
