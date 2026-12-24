import { Link } from "@tanstack/react-router";

export function BrandMark({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="9" className="fill-logo" />
      <rect x="0.75" y="0.75" width="30.5" height="30.5" rx="8.4" className="fill-none stroke-logo-violet" strokeWidth="1.2" />
      <path
        d="M8 22.2c2.5-7.4 4.7-10.4 8-10.4s5.5 3 8 10.4"
        className="fill-none stroke-logo-cyan"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <circle cx="16" cy="12.2" r="2.15" className="fill-logo-violet" />
    </svg>
  );
}

export function BrandLockup({ to = "/" }: { to?: "/" | "/app" }) {
  return (
    <Link to={to} className="inline-flex min-h-11 items-center gap-2.5">
      <BrandMark />
      <span className="font-display text-lg leading-none tracking-tight text-paper">
        Social Boost <span className="text-violet">AI</span>
      </span>
    </Link>
  );
}
