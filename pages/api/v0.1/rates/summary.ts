import { NextApiRequest, NextApiResponse } from "next";
import dayjs from "dayjs";

import withApiHandler from "@/lib/api/withApiHandler";
import { getSymbolOverview } from "@/lib/api/db";

export default withApiHandler(async (_: NextApiRequest, res: NextApiResponse) => {
  const overview = await getSymbolOverview();

  const now = dayjs();
  res.setHeader("Cache-Control", `max-age=${now.endOf("hour").diff(now, "seconds")}`);
  res.status(200).json(overview);
});
