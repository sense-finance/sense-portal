/** @jsxImportSource theme-ui */
import * as React from "react";
import { keyframes } from "@emotion/react";
import { random, range } from "../lib/utils";
import { usePrefersReducedMotion } from "../lib/hooks/usePrefersReducedMotion";
import { useRandomInterval } from "../lib/hooks/useRandomInterval";

// Default color is a bright yellow
const DEFAULT_COLOR = "hsl(50deg, 100%, 50%)";

type Style = {
  top: string;
  left: string;
  zIndex: number;
};

type Sparkle = {
  id: string;
  createdAt: number;
  color: string;
  size: number;
  style: Style;
};

const generateSparkle = (color: string = DEFAULT_COLOR): Sparkle => ({
  id: String(random(10000, 99999)),
  createdAt: Date.now(),
  color,
  size: random(10, 20),
  style: {
    top: `${random(0, 100)}%`,
    left: `${random(0, 100)}%`,
    zIndex: 2,
  },
});

type SparkleProps = {
  color: string;
  size: number;
  style: Style;
};

const comeInOut = keyframes`
  0% {
    transform: scale(0);
  }
  50% {
    transform: scale(1);
  }
  100% {
    transform: scale(0);
  }
`;

const spin = keyframes`
  0% {
    transform: rotate(0deg);
  }
  100% {
    transform: rotate(180deg);
  }
`;

const path =
  "M80 0C80 0 84.2846 41.2925 101.496 58.504C118.707 75.7154 160 80 160 80C160 80 118.707 84.2846 101.496 101.496C84.2846 118.707 80 160 80 160C80 160 75.7154 118.707 58.504 101.496C41.2925 84.2846 0 80 0 80C0 80 41.2925 75.7154 58.504 58.504C75.7154 41.2925 80 0 80 0Z";

const Sparkle = ({ color, size, style }: SparkleProps) => (
  <span
    sx={{
      position: "absolute",
      display: "block",
      pointerEvents: "none",
      "@media (prefers-reduced-motion: no-preference)": {
        animation: `${comeInOut} 700ms forwards`,
      },
      ...style,
    }}
  >
    <svg
      width={size}
      height={size}
      viewBox="0 0 160 160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      sx={{
        "@media (prefers-reduced-motion: no-preference)": {
          animation: `${spin} 1000ms linear`,
        },
      }}
    >
      <path d={path} fill={color} />
    </svg>
  </span>
);

type SparklesProps = {
  color: string;
};

export const Sparkles = ({
  color = DEFAULT_COLOR,
  children,
  ...props
}: React.PropsWithChildren<SparklesProps>): JSX.Element | null => {
  const [sparkles, setSparkles] = React.useState(() => range(3).map(() => generateSparkle(color)));

  const prefersReducedMotion = usePrefersReducedMotion();

  useRandomInterval(
    () => {
      const sparkle = generateSparkle(color);

      const now = Date.now();

      const nextSparkles = sparkles.filter((sp) => {
        const delta = now - sp.createdAt;
        return delta < 750;
      });

      nextSparkles.push(sparkle);

      setSparkles(nextSparkles);
    },
    prefersReducedMotion ? null : 500,
    prefersReducedMotion ? null : 1000
  );

  return (
    <span
      style={{
        position: "relative",
        display: "inline-block",
      }}
      {...props}
    >
      {sparkles.map((sparkle) => (
        <Sparkle key={sparkle.id} color={sparkle.color} size={sparkle.size} style={sparkle.style} />
      ))}
      <strong
        style={{
          position: "relative",
          zIndex: 1,
          fontWeight: "bold",
        }}
      >
        {children}
      </strong>
    </span>
  );
};
