import advancedFormat from "dayjs/plugin/advancedFormat";
import relativeTime from "dayjs/plugin/relativeTime";
import utc from "dayjs/plugin/utc";
import duration, { Duration as DayjsDuration } from "dayjs/plugin/duration";
import localeData from "dayjs/plugin/localeData";
import "dayjs/locale/en";

import day from "dayjs";

day.extend(advancedFormat);
day.extend(relativeTime);
day.extend(duration);
day.extend(utc);
day.extend(localeData);
day.locale("en");

export type Duration = DayjsDuration;
export { day as dayjs };
