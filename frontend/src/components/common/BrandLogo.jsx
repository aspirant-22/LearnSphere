/**
 * @AUTHOR: Garima Mittal
 * @FILE: BrandLogo.jsx
 * @RESPONSIBILITY: Renders the LearnSphere brand mark and wordmark consistently across navigation and auth screens.
 * @DEPENDENCIES: lucide-react
 */

import { Sparkles } from "lucide-react";

export default function BrandLogo({ compact = false }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-accent-600 text-white shadow-sm">
        <Sparkles className="h-5 w-5" />
      </div>
      {!compact && (
        <div className="flex flex-col leading-tight">
          <span className="text-[15px] font-bold tracking-tight text-slate-900">
            LearnSphere
          </span>
          <span className="text-[11px] font-medium text-slate-500">
            AI Learning Studio
          </span>
        </div>
      )}
    </div>
  );
}
