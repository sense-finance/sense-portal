import { NextApiRequest, NextApiResponse } from "next";

import withApiHandler from "@/lib/api/withApiHandler";

const addresses = new Set([
  "0x516835763Db69d4e5Cca5b3f07167e6BAbfa39f3", // Alex
  "0xD7971C65C9726F7108A9C80F6415544A6A54EfC9", // Aby
  "0xA7D46B6E8085DBe037566112E077f5C4a4989652", // Jpark
  "0x06C43Fc89886DD1B33980eA969250f1d44B02919", // Fede
  "0x24C694d193B19119bcDea9D40a3b0bfaFb281E6D", // Kenton
]);

export default withApiHandler(
  async (req: NextApiRequest, res: NextApiResponse) => {
    if (req.method === "POST") {
      res.status(200).json(addresses.has(req.body));
    } else {
      res.status(404);
    }
  },
  { allowPost: true }
);
