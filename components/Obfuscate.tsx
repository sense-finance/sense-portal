/** @jsxImportSource theme-ui */
import { PropsWithChildren } from "react";
import { ThemeUIStyleObject } from "theme-ui";
import WithTooltip from "./WithTooltip";

interface ObfuscateProps {
  reason?: string;
  sx?: ThemeUIStyleObject;
}

export default function Obfuscate({ reason, children, ...props }: PropsWithChildren<ObfuscateProps>) {
  const blurred = (
    <div
      sx={{ filter: "blur(0.5rem)", pointerEvents: "none", display: "inline-block", userSelect: "none" }}
      {...props}
    >
      {children}
    </div>
  );
  return reason ? <WithTooltip content={reason}>{blurred}</WithTooltip> : blurred;
}
