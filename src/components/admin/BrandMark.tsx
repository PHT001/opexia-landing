/** Logo OpexIA (Inter, « IA » en dégradé bleu, comme le logo officiel). */
export function BrandMark({ size = 20 }: { size?: number }) {
  return (
    <span
      className="inline-flex items-baseline font-semibold tracking-[-0.03em] select-none"
      style={{ fontSize: size, lineHeight: 1 }}
    >
      <span style={{ color: "var(--a-text)" }}>Opex</span>
      <span
        style={{
          backgroundImage: "linear-gradient(180deg, #1d4fd8 0%, #3b82f6 55%, #8ab8ff 100%)",
          WebkitBackgroundClip: "text",
          backgroundClip: "text",
          color: "transparent",
        }}
      >
        IA
      </span>
    </span>
  );
}
