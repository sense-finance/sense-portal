import { NextApiRequest, NextApiResponse } from "next";

import withApiHandler from "@/lib/api/withApiHandler";
import { getSymbolOverview } from "@/lib/api/db";

export default withApiHandler(async (_: NextApiRequest, res: NextApiResponse) => {
  const overview = await getSymbolOverview();

  // TODO proper timezones
  // TODO: auto-scale appropriately
  // TODO threshold

  res.status(200).json(overview);
});
