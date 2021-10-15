import advancedFormat from "dayjs/plugin/advancedFormat";
import day from "dayjs";

day.extend(advancedFormat);

export { day as dayjs };
