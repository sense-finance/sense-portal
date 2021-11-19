import { NextApiRequest, NextApiResponse } from "next";
import dayjs from "dayjs";
import cache from "@/lib/api/cache";

import withApiHandler from "@/lib/api/withApiHandler";
import { getSymbolOverview } from "@/lib/api/db";

export default withApiHandler(async (_: NextApiRequest, res: NextApiResponse) => {
  const now = dayjs();
  const overviewExpiry = now.endOf("hour").diff(now, "seconds");
  const overview = await cache(
    "overview",
    () => getSymbolOverview().then((r) => JSON.stringify(r)),
    overviewExpiry
  );

  res.setHeader("Cache-Control", `max-age=${overviewExpiry}`);
  res.status(200).json(overview);
});
