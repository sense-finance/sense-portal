import advancedFormat from "dayjs/plugin/advancedFormat";
import relativeTime from "dayjs/plugin/relativeTime";
import utc from "dayjs/plugin/utc";
import day from "dayjs";

day.extend(advancedFormat);
day.extend(relativeTime);
day.extend(utc);

export { day as dayjs };
