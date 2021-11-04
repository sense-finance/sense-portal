import advancedFormat from "dayjs/plugin/advancedFormat";
import utc from "dayjs/plugin/utc";
import day from "dayjs";

day.extend(advancedFormat);
day.extend(utc);

export { day as dayjs };
