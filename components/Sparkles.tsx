/** @jsxImportSource theme-ui */
import * as React from "react";
import { keyframes } from "@emotion/react";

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

const random = (min: number, max: number) => Math.floor(Math.random() * (max - min)) + min;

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

const growAndShrink = keyframes`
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
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(180deg);
  }
`;

const Sparkle = ({ color, size, style }: SparkleProps) => (
  <div
    sx={{
      position: "absolute",
      pointerEvents: "none",
      animation: `${growAndShrink} 600ms ease-in-out forwards`,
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
        animation: `${spin} 600ms linear forwards`,
      }}
    >
      <path
        d="M80 0C80 0 84.2846 41.2925 101.496 58.504C118.707 75.7154 160 80 160 80C160 80 118.707 84.2846 101.496 101.496C84.2846 118.707 80 160 80 160C80 160 75.7154 118.707 58.504 101.496C41.2925 84.2846 0 80 0 80C0 80 41.2925 75.7154 58.504 58.504C75.7154 41.2925 80 0 80 0Z"
        fill={color}
      />
    </svg>
  </div>
);

type SparklesProps = {
  children: React.ReactNode;
};

export const Sparkles = ({ children }: SparklesProps): JSX.Element | null => {
  const [isMounted, setIsMounted] = React.useState(false);

  React.useEffect(() => {
    setIsMounted(true);
  }, []);

  const sparkle = generateSparkle();

  return isMounted ? (
    <span
      style={{
        position: "relative",
        display: "inline-block",
      }}
    >
      <Sparkle color={sparkle.color} size={sparkle.size} style={sparkle.style} />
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
  ) : null;
};
