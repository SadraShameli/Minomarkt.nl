import React from 'react';
import LighthouseNoData from './lighthouse-no-data';
import LighthouseError from './lighthouse-error';
import LighthouseReport from './lighthouse-report';
import ConfigValues from '../../es6/config-values';

export default class LighthouseTab extends React.Component {
	render() {
		const report = ConfigValues.get('report', 'lighthouse');
		const startTime = ConfigValues.get('start_time', 'lighthouse');

		// In-progress scans must resume even if a transient Hub error was stored.
		if (startTime || report.no_data) {
			return (
				<LighthouseNoData startTime={startTime} image={report.image} />
			);
		}

		if (report.error) {
			return <LighthouseError message={report.message} />;
		}

		return <LighthouseReport startTime={startTime} />;
	}
}
