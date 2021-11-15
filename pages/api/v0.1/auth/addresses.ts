import { NextApiRequest, NextApiResponse } from "next";

import withApiHandler from "@/lib/api/withApiHandler";

export default withApiHandler(async (_: NextApiRequest, res: NextApiResponse) => {
  // const addresses = await getBetaUserAddresses();
  const addresses = ["0x516835763Db69d4e5Cca5b3f07167e6BAbfa39f3"];

  // res.setHeader("Cache-Control", "TODO");
  res.status(200).json(addresses);
});
