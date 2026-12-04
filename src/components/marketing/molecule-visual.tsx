import { cn } from "@/lib/utils";

export function MoleculeVisual({ className }: { className?: string }) {
  return (
    <div className={cn("relative mx-auto aspect-square w-full max-w-[560px]", className)}>
      <div className="absolute inset-[12%] rounded-full bg-teal/10 blur-3xl" />
      <div className="absolute inset-[26%] rounded-full bg-cyan/10 blur-2xl" />

      <svg
        viewBox="0 0 560 560"
        className="relative size-full"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="edge" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#2dd4bf" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#60a5fa" stopOpacity="0.5" />
          </linearGradient>
          <radialGradient id="node" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ccfbf1" />
            <stop offset="55%" stopColor="#2dd4bf" />
            <stop offset="100%" stopColor="#0f766e" />
          </radialGradient>
          <radialGradient id="node-violet" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ede9fe" />
            <stop offset="55%" stopColor="#a78bfa" />
            <stop offset="100%" stopColor="#6d28d9" />
          </radialGradient>
          <filter id="glow" x="-80%" y="-80%" width="260%" height="260%">
            <feGaussianBlur stdDeviation="7" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <g opacity="0.45">
          <ellipse
            cx="280"
            cy="280"
            rx="210"
            ry="118"
            stroke="#2dd4bf"
            strokeOpacity="0.22"
            strokeDasharray="3 7"
            transform="rotate(-22 280 280)"
          />
          <ellipse
            cx="280"
            cy="280"
            rx="186"
            ry="92"
            stroke="#60a5fa"
            strokeOpacity="0.2"
            strokeDasharray="2 8"
            transform="rotate(34 280 280)"
          />
          <ellipse
            cx="280"
            cy="280"
            rx="238"
            ry="142"
            stroke="#a78bfa"
            strokeOpacity="0.14"
            strokeDasharray="2 10"
            transform="rotate(78 280 280)"
          />
        </g>

        <g className="animate-orbit" style={{ transformOrigin: "280px 280px" }}>
          <circle cx="280" cy="280" r="226" stroke="#2dd4bf" strokeOpacity="0.16" />
          <circle cx="280" cy="54" r="4" fill="#2dd4bf" filter="url(#glow)" />
          <circle cx="506" cy="280" r="3" fill="#60a5fa" filter="url(#glow)" />
        </g>

        <g stroke="url(#edge)" strokeWidth="2.2" strokeLinecap="round" filter="url(#glow)">
          <path d="M280 160 L372 214" />
          <path d="M372 214 L372 322" />
          <path d="M372 322 L280 376" />
          <path d="M280 376 L188 322" />
          <path d="M188 322 L188 214" />
          <path d="M188 214 L280 160" />
          <path d="M372 214 L452 168" />
          <path d="M188 214 L108 168" />
          <path d="M280 376 L280 456" />
          <path d="M280 160 L280 84" />
        </g>

        <g filter="url(#glow)">
          <circle cx="280" cy="160" r="14" fill="url(#node)" />
          <circle cx="372" cy="214" r="11" fill="url(#node-violet)" />
          <circle cx="372" cy="322" r="14" fill="url(#node)" />
          <circle cx="280" cy="376" r="11" fill="url(#node-violet)" />
          <circle cx="188" cy="322" r="14" fill="url(#node)" />
          <circle cx="188" cy="214" r="11" fill="url(#node-violet)" />
          <circle cx="452" cy="168" r="7" fill="#60a5fa" />
          <circle cx="108" cy="168" r="7" fill="#a78bfa" />
          <circle cx="280" cy="456" r="6" fill="#2dd4bf" />
          <circle cx="280" cy="84" r="6" fill="#60a5fa" />
        </g>

        <g fill="#e7eef8" fillOpacity="0.55" fontFamily="var(--font-jetbrains)" fontSize="9">
          <text x="292" y="150">N</text>
          <text x="382" y="210">O</text>
          <text x="382" y="328">N</text>
          <text x="288" y="390">S</text>
          <text x="164" y="328">N</text>
          <text x="164" y="210">O</text>
        </g>
      </svg>

      <div className="absolute left-[2%] top-[26%] animate-float rounded-full border border-teal/25 bg-card/80 px-3 py-1.5 font-mono text-[10px] text-teal shadow-lg backdrop-blur-md">
        pIC50 = 8.4
      </div>
      <div className="absolute right-[1%] top-[18%] animate-float-slow rounded-full border border-violet/25 bg-card/80 px-3 py-1.5 font-mono text-[10px] text-violet shadow-lg backdrop-blur-md">
        EGFR · CHEMBL203
      </div>
      <div className="absolute bottom-[22%] left-[1%] animate-float-slow rounded-full border border-cyan/25 bg-card/80 px-3 py-1.5 font-mono text-[10px] text-cyan shadow-lg backdrop-blur-md">
        Morgan 2048
      </div>
      <div className="absolute bottom-[14%] right-[3%] animate-float rounded-full border border-amber/25 bg-card/80 px-3 py-1.5 font-mono text-[10px] text-amber shadow-lg backdrop-blur-md">
        AD: in-domain
      </div>
    </div>
  );
}
