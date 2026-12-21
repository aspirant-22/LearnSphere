/**
 * @AUTHOR: Garima Mittal
 * @FILE: LoadingScreen.jsx
 * @RESPONSIBILITY: Displays a clean full-viewport loading indicator while restoring the user session or loading route chunks.
 * @DEPENDENCIES: BrandLogo
 */

import BrandLogo from "./BrandLogo";

export default function LoadingScreen({ message = "Loading LearnSphere..." }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4">
      <BrandLogo />
      <div className="mt-6 h-1.5 w-40 overflow-hidden rounded-full bg-slate-200">
        <div className="h-full w-1/2 animate-pulse rounded-full bg-brand-600" />
      </div>
      <p className="mt-3 text-sm font-medium text-slate-500">{message}</p>
    </div>
  );
}
