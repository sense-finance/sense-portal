import { NextApiRequest, NextApiResponse } from "next";

import withApiHandler from "@/lib/api/withApiHandler";
import { getSymbolOverview } from "@/lib/api/db";

export default withApiHandler(async (_: NextApiRequest, res: NextApiResponse) => {
  const overview = await getSymbolOverview();

  res.status(200).json(overview);
});
