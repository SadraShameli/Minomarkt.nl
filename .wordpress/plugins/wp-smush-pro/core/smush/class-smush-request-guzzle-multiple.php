<?php

namespace Smush\Core\Smush;

use Smush\Core\File_System;
use Smush\Core\Server_Utils;
use Smush_Vendor\GuzzleHttp\Client;
use Smush_Vendor\GuzzleHttp\Pool;
use Smush_Vendor\GuzzleHttp\Promise\Create;
use Smush_Vendor\GuzzleHttp\Psr7\Response;
use Smush_Vendor\GuzzleHttp\Psr7\Utils;
use Smush_Vendor\GuzzleHttp\Exception\RequestException;
use Smush_Vendor\GuzzleHttp\Exception\ConnectException;
use Smush_Vendor\GuzzleHttp\Exception\ClientException;
use Smush_Vendor\GuzzleHttp\Exception\ServerException;
use WP_Error;

class Smush_Request_Guzzle_Multiple extends Smush_Request {
	/**
	 * How many uploads the pool keeps in flight at once.
	 *
	 * The pool used to send every size of an attachment at the same time with no ceiling — 10-20
	 * concurrent requests, while the background process may be smushing several attachments. Small
	 * shared hosts enforce low per-user connection and entry-process limits and throttle or drop that
	 * burst, which is the shape of the correlated 504 / connection-error peaks in telemetry. Lower it
	 * with `wp_smush_parallel_concurrency`; raising it past the number of sizes in the batch does
	 * nothing, because that is the ceiling applied below.
	 */
	const DEFAULT_CONCURRENCY = 8;
	/**
	 * @var Client
	 */
	private $client;
	/**
	 * @var Guzzle_Client_Factory
	 */
	private $client_factory;
	/**
	 * @var Server_Utils
	 */
	private $server_utils;

	public function __construct( $options ) {
		parent::__construct( $options );

		$this->server_utils   = new Server_Utils();
		$this->client_factory = new Guzzle_Client_Factory( new Guzzle_Client_Config() );
		$this->client         = $this->client_factory->get(
			$this->get_url(),
			$this->get_timeout(),
			$this->get_connect_timeout()
		);
	}

	public function do_requests( $file_paths ) {
		$responses         = array();
		$request_generator = $this->make_request_generator();
		$pool              = new Pool( $this->client, $request_generator( $file_paths ), array(
			'concurrency' => $this->get_concurrency( count( $file_paths ) ),
			'fulfilled'   => function ( $response, $size_key ) use ( $file_paths, &$responses ) {
				$file_path = $file_paths[ $size_key ];

				// Convert to a response that looks like standard WP HTTP API responses
				$response = $this->multi_to_singular_response( $response );

				$this->do_action( $response, $file_path );

				// Call the actual on complete callback
				$responses[ $size_key ] = call_user_func( $this->get_on_complete(), $response, $size_key, $file_path );
			},
			'rejected'    => function ( $reason, $size_key ) use ( $file_paths, &$responses ) {
				list( $reason_code, $reason_message ) = $this->extract_error_details( $reason );

				$file_path = $file_paths[ $size_key ];

				$response = new WP_Error( $reason_code, $reason_message );
				$this->do_action( $response, $file_path );

				// Call the actual on complete callback
				$responses[ $size_key ] = call_user_func( $this->get_on_complete(), $response, $size_key, $file_path );
			},
		) );

		$pool->promise()->wait();

		return $responses;
	}

	/**
	 * How many requests the pool may have in flight at once.
	 *
	 * @param int $file_path_count Sizes in this batch, which is the ceiling: more concurrent
	 *                             requests than there are uploads to send achieves nothing.
	 *
	 * @return int
	 */
	private function get_concurrency( $file_path_count ) {
		/**
		 * Filters how many image uploads Smush sends at the same time.
		 *
		 * Lower it on a host that still throttles the parallel requests. It is never raised above
		 * the number of sizes in the batch.
		 *
		 * @since 4.4.0
		 *
		 * @param int $concurrency Maximum concurrent uploads.
		 */
		$concurrency = (int) apply_filters( 'wp_smush_parallel_concurrency', self::DEFAULT_CONCURRENCY );

		return min( max( 1, $concurrency ), $file_path_count );
	}

	private function extract_error_details( $error ) {
		$error_code    = '';
		$error_message = '';
		if ( $error instanceof WP_Error ) {
			$error_code    = $error->get_error_code();
			$error_message = $error->get_error_message();
		} elseif ( is_a( $error, '\Exception' ) ) {
			$error_code    = $error->getCode();
			$error_message = $error->getMessage();
		} elseif ( is_string( $error ) ) {
			$error_code    = $error;
			$error_message = $error;
		}

		if ( empty( $error_code ) && ! empty( $error_message ) ) {
			$error_message_lowercase = strtolower( $error_message );
			if ( $error instanceof ConnectException ) {
				$error_code = $this->map_connect_exception_error_code( $error_message_lowercase );
			} elseif ( $error instanceof ClientException ) {
				$error_code = 'client-error';
			} elseif ( $error instanceof ServerException ) {
				$error_code = 'server-error';
			} elseif ( $error instanceof RequestException ) {
				$error_code = 'request-error';
			}
		}

		if ( empty( $error_code ) ) {
			$error_code    = 'unknown-error';
			$error_message = $error_message ? $error_message : 'An unknown error occurred when trying to send the request.';
		}

		return array( $error_code, $error_message );
	}

	private function map_connect_exception_error_code( $error_message_lowercase ) {
		$error_map = array(
			'curl error 35'          => 'ssl-error',
			'ssl'                    => 'ssl-error',
			'curl error 28'          => 'timeout-error',
			'timed out'              => 'timeout-error',
			'curl error 6'           => 'host-resolution-error',
			'could not resolve host' => 'host-resolution-error',
			'curl error 7'           => 'connection-failed-error',
			'failed to connect'      => 'connection-failed-error',
		);

		foreach ( $error_map as $error_string => $code ) {
			if ( false !== strpos( $error_message_lowercase, $error_string ) ) {
				return $code;
			}
		}

		return 'connection-error';
	}

	/**
	 * @param $guzzle_response Response
	 *
	 * @return array
	 */
	private function multi_to_singular_response( $guzzle_response ) {
		return array(
			'body'     => $guzzle_response->getBody()->getContents(),
			'response' => array( 'code' => $guzzle_response->getStatusCode() ),
		);
	}

	/**
	 * @return \Closure
	 */
	private function make_request_generator() {
		return function ( $file_paths ) {
			foreach ( $file_paths as $size_key => $file_path ) {
				yield $size_key => function () use ( $file_path ) {
					$body = $this->get_body( $file_path );
					if ( is_wp_error( $body ) ) {
						// No request for this size rather than one carrying a body we never read.
						// The rejection travels the same path as a transport failure, so the caller
						// still sees exactly one error for this size key.
						return Create::rejectionFor( $body );
					}

					// Timeouts, TLS and proxy come from the client defaults, so that
					// `wp_smush_guzzle_client_config` can override them for a site.
					return $this->client->postAsync( $this->get_url(), array(
						'headers'    => $this->get_api_request_headers( $file_path ),
						'body'       => $body,
						'user-agent' => $this->get_user_agent(),
					) );
				};
			}
		};
	}

	/**
	 * The body of one upload, or a WP_Error when there is nothing to send.
	 *
	 * @param string $file_path
	 *
	 * @return string|\Smush_Vendor\Psr\Http\Message\StreamInterface|WP_Error
	 */
	private function get_body( $file_path ) {
		if ( $this->is_streaming_enabled() ) {
			// Checked first so that the ordinary failures — missing file, permissions, open_basedir —
			// are reported as this error rather than as a PHP warning from `fopen()`.
			if ( ! is_readable( $file_path ) ) {
				return $this->make_file_not_readable_error( $file_path );
			}

			$file_handle = fopen( $file_path, 'rb' );
			if ( false === $file_handle ) {
				// Readable can still fail to open: a file descriptor limit, or the file going away
				// between the two calls.
				return $this->make_file_not_readable_error( $file_path );
			}

			return Utils::streamFor( $file_handle );
		}

		$file_contents = $this->get_full_file_contents( $file_path );
		if ( empty( $file_contents ) ) {
			return $this->make_file_not_readable_error( $file_path );
		}

		return $file_contents;
	}

	/**
	 * An empty body is never a valid upload. `Utils::streamFor( false )` casts to an empty string
	 * and a failed read returns one, so both would reach the API as a zero byte POST that it cannot
	 * tell apart from a real rejection — and which it may well retry.
	 *
	 * @param string $file_path
	 *
	 * @return WP_Error
	 */
	private function make_file_not_readable_error( $file_path ) {
		return new WP_Error(
			'file-not-readable',
			sprintf(
				/* translators: %s: file name. */
				__( 'Could not read the file: %s', 'wp-smushit' ),
				basename( $file_path )
			)
		);
	}

	/**
	 * @param $response
	 * @param $file_path
	 *
	 * @return void
	 */
	private function do_action( $response, $file_path ) {
		do_action( 'smush_http_api_debug', $response, array(
			'url'        => $this->get_url(),
			'headers'    => $this->get_api_request_headers( $file_path ),
			'type'       => 'POST',
			'data'       => "[streamed $file_path]",
			'timeout'    => $this->get_timeout(),
			'user-agent' => $this->get_user_agent(),
		) );
	}

	public function is_supported() {
		$curl_version              = function_exists( 'curl_version' ) ? curl_version() : array( 'version' => 0 );
		$curl_version_supported    = version_compare( $curl_version['version'], '7.19.4', '>=' );
		$allow_url_fopen_supported = $this->server_utils->is_function_supported( 'allow_url_fopen' );
		$php_version_supported     = version_compare( PHP_VERSION, '7.2.5', '>=' );

		return $php_version_supported && ( $allow_url_fopen_supported || $curl_version_supported );
	}
}
