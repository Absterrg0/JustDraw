type BrandMarkProps = {
  className?: string;
  title?: string;
};

export function BrandMark({ className, title }: BrandMarkProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <rect x="3" y="3" width="58" height="58" rx="16" fill="currentColor" />
      <path d="M44 3H45C53.837 3 61 10.163 61 19V20H44V3Z" fill="var(--brand-cobalt, #4263eb)" />
      <path d="M39.5 16V39.75C39.5 47.25 35.05 52 28.55 52C22.5 52 18.25 48.55 17.5 42.7" stroke="var(--brand-paper, #faf9f6)" strokeWidth="5.5" strokeLinecap="round" />
      <path d="M17 53.5C24.3 55.45 31.4 55.1 38.15 52.55" stroke="var(--brand-paper, #faf9f6)" strokeWidth="1.35" strokeLinecap="round" opacity=".76" />
    </svg>
  );
}

export function BrandLockup({ compact = false }: { compact?: boolean }) {
  return (
    <span className={`brand-lockup${compact ? " is-compact" : ""}`} aria-label="JustDraw, thoughtful sketchbook">
      <BrandMark className="brand-mark-art" />
      <span className="brand-wording">
        <strong>JustDraw</strong>
        <small>thoughtful sketchbook</small>
      </span>
    </span>
  );
}
