import logoBwSmallUrl from "./logo-bw-small.png";
import logoBwUrl from "./logo-bw.png";
import logoColourUrl from "./logo.png";

type LogoProps = {
  height?: number;
  className?: string;
  variant?: "bw" | "colour";
  // swap to small square logo when view is narrower than COMPACT_BELOW_PX
  responsive?: boolean;
};

const LOGO_URLS = {
  bw: logoBwUrl,
  colour: logoColourUrl,
};

const COMPACT_BELOW_PX = 1400;

export function Logo({ height = 32, className, variant = "bw", responsive = false }: LogoProps) {
  const img = (
    <img
      src={LOGO_URLS[variant]}
      alt="X-OverSpacer"
      style={{ height, width: "auto" }}
      className={className}
    />
  );

  if (!responsive || variant !== "bw") return img;

  return (
    <picture>
      <source media={`(max-width: ${COMPACT_BELOW_PX - 1}px)`} srcSet={logoBwSmallUrl} />
      {img}
    </picture>
  );
}
