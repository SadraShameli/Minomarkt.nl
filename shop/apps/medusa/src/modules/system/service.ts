import { MedusaService } from '@medusajs/framework/utils';
import { JobRun } from './models/job-run';
import { Message } from './models/message';
import { OutsideCopy } from './models/outside-copy';
import { ReportFile } from './models/report-file';
import { SearchWord } from './models/search-word';
import { Setting } from './models/setting';
import { SettingVersion } from './models/setting-version';

export class SystemService extends MedusaService({
    Setting,
    SettingVersion,
    Message,
    JobRun,
    ReportFile,
    OutsideCopy,
    SearchWord,
}) {}
