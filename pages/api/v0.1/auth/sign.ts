import { NextApiRequest, NextApiResponse } from "next";

import withApiHandler from "@/lib/api/withApiHandler";
import { getSignature, insertSignature } from "@/lib/db";

export default withApiHandler(
  async (req: NextApiRequest, res: NextApiResponse) => {
    if (req.method === "POST") {
      const { account, signature } = JSON.parse(req.body);
      await insertSignature(account, signature);
      res.status(200).send("OK");
    } else {
      const account = req.query.account;
      if (typeof account !== "string") return res.status(400).json({ error: "Account must be a string" });
      const signature = await getSignature(account);
      res.json({ signed: !!signature });
    }
  },
  { allowPost: true }
);
