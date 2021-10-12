/** @jsxImportSource theme-ui */
import { Box, Flex, Text, Image, jsx } from "theme-ui";
import { useEffect } from "react";
import { css } from "@emotion/react";

export default function BlockIndicator({ live, latestBlock }: { live: boolean; latestBlock?: number }) {
  const _live = live && latestBlock !== undefined;
  return (
    <Flex sx={{ alignItems: "center", position: "relative" }}>
      <Box
        key={latestBlock}
        css={css`
          position: absolute;
          top: 50%;
          transform: translateX(-50%) translateY(-50%);
          width: 1.2rem;
          height: 1.2rem;

          &:before {
            content: "";
            position: relative;
            display: block;
            width: 250%;
            height: 250%;
            box-sizing: border-box;
            margin-left: -75%;
            margin-top: -75%;
            border-radius: 4.5rem;
            background-color: ${_live ? "#13DA9E" : "#FB2F2F"};
            animation: pulse 2.5s cubic-bezier(0.215, 0.61, 0.355, 1) infinite;
          }

          &:after {
            content: "";
            position: absolute;
            left: 0;
            top: 0;
            display: block;
            width: 100%;
            height: 100%;
            background-color: #13da9e;
            border-radius: 5rem;
            animation: circle 2.5s cubic-bezier(0.455, 0.03, 0.515, 0.955) -0.4s infinite;
          }

          ${_live
            ? `@keyframes pulse {
            0% {
              transform: scale(0.33);
            }
            80%,
            100% {
              opacity: 0;
            }
          }
          
          @keyframes circle {
            0% {
              transform: scale(0.8);
            }
            50% {
              transform: scale(1);
            }
            100% {
              transform: scale(0.8);
            }`
            : ""}
        `}
      />
      <Text sx={{ ml: 3 }}>
        Block{" "}
        {_live
          ? (latestBlock as number).toLocaleString(undefined, {
              minimumFractionDigits: 0,
            })
          : "–"}
      </Text>
    </Flex>
  );
}
