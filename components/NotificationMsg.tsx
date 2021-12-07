/** @jsxImportSource theme-ui */
import Link from "next/link";

import { getNetwork } from "@/lib/network";

export default function NotificationMsg({ message }: { message: string }): JSX.Element {
  return (
    <>
      {message}

      <Link href={`/${getNetwork()}/portfolio`}>
        <a
          sx={{
            color: "primary",
            "&:hover": {
              color: "darkerPrimary",
              cursor: "pointer",
            },
          }}
        >
          View your position
        </a>
      </Link>
    </>
  );
}
