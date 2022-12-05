/** @jsxImportSource theme-ui */
import { PropsWithChildren } from "react";
import { ThemeUIStyleObject, Text } from "theme-ui";
import WithTooltip from "./WithTooltip";

interface ObfuscateProps {
  sx?: ThemeUIStyleObject;
}

const reason = (
  <div>
    <Text>
      We do not currently support cost basis for PT/YT positions that have had a portion of their balance
      transferred out or sourced:
    </Text>
    <ol type="1" sx={{ px: 3, py: 2, m: 0 }}>
      <li>After RLV ejection</li>
      <li>After removing liquidity (excess PTs)</li>
      <li>After adding liquidity (excess YTs)</li>
      <li>After issuing PTs & YTs</li>
      <li>After combining PTs & YTs</li>
    </ol>
  </div>
);

export default function Obfuscate({ children, ...props }: PropsWithChildren<ObfuscateProps>) {
  const blurred = (
    <div
      sx={{ filter: "blur(0.5rem)", pointerEvents: "none", display: "inline-block", userSelect: "none" }}
      {...props}
    >
      {children}
    </div>
  );
  return (
    <WithTooltip content={reason} sx={{ maxWidth: "35rem" }}>
      {blurred}
    </WithTooltip>
  );
}
