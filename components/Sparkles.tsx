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

const Sparkle = ({ color, size, style }: SparkleProps) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 160 160"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    style={{
      position: "absolute",
      pointerEvents: "none",
      ...style,
    }}
  >
    <path
      d="M80 0C80 0 84.2846 41.2925 101.496 58.504C118.707 75.7154 160 80 160 80C160 80 118.707 84.2846 101.496 101.496C84.2846 118.707 80 160 80 160C80 160 75.7154 118.707 58.504 101.496C41.2925 84.2846 0 80 0 80C0 80 41.2925 75.7154 58.504 58.504C75.7154 41.2925 80 0 80 0Z"
      fill={color}
    />
  </svg>
);

type SparklesProps = {
  children: React.ReactNode;
};

export const Sparkles = ({ children }: SparklesProps): JSX.Element => {
  const sparkle = generateSparkle();

  return (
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
  );
};
