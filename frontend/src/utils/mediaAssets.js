/**
 * @AUTHOR: Garima Mittal
 * @FILE: mediaAssets.js
 * @RESPONSIBILITY: Exports verified high-resolution Unsplash photography URLs, course/avatar resolvers, and the SafeImage fallback component.
 * @DEPENDENCIES: react
 */

import { createElement, useEffect, useState } from "react";

export const MEDIA_ASSETS = {
  // University students collaborating with laptops and digital study notes
  loginHero:
    "https://images.unsplash.com/photo-1758270705518-b61b40527e76?auto=format&fit=crop&w=1400&q=80",
  // Modern AI/tech study workspace photo for the Instructor Welcome Banner
  instructorBanner:
    "https://images.unsplash.com/photo-1544847558-3ccacb31ee7f?auto=format&fit=crop&w=1200&q=80",
  avatars: {
    instructor:
      "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=320&q=80",
    student1:
      "https://images.unsplash.com/photo-1637357186829-9f91ddcca1ec?auto=format&fit=crop&w=320&q=80",
    student2:
      "https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=320&q=80",
  },
  courseCovers: {
    operatingSystems:
      "https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=1200&q=80",
    databaseSystems:
      "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1200&q=80",
    computerNetworks:
      "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1200&q=80",
    defaultCover:
      "https://images.unsplash.com/photo-1692106979244-a2ac98253f6b?auto=format&fit=crop&w=1200&q=80",
  },
};

export function getInitials(fullName = "LS") {
  const parts = String(fullName).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return "LS";
  }
  return parts
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

export function getUserAvatarUrl(userOrPersona = {}) {
  const email = String(userOrPersona?.email || "").toLowerCase();
  const role = String(userOrPersona?.role || "").toLowerCase();
  const name = String(userOrPersona?.name || userOrPersona?.subtitle || "").toLowerCase();

  if (email.includes("student2") || name.includes("priya")) {
    return MEDIA_ASSETS.avatars.student2;
  }
  if (email.includes("student") || role === "student" || name.includes("aarav")) {
    return MEDIA_ASSETS.avatars.student1;
  }
  return MEDIA_ASSETS.avatars.instructor;
}

export function getCourseCoverUrl(course = {}) {
  const explicitThumbnail = String(course?.thumbnail || "").trim();
  if (
    explicitThumbnail.startsWith("https://") ||
    explicitThumbnail.startsWith("http://")
  ) {
    return explicitThumbnail;
  }

  const combinedText = `${course?.title || ""} ${course?.category || ""}`.toLowerCase();

  if (
    combinedText.includes("database") ||
    combinedText.includes("dbms") ||
    combinedText.includes("sql") ||
    combinedText.includes("analytics")
  ) {
    return MEDIA_ASSETS.courseCovers.databaseSystems;
  }

  if (
    combinedText.includes("network") ||
    combinedText.includes("server") ||
    combinedText.includes("protocol") ||
    combinedText.includes("distributed")
  ) {
    return MEDIA_ASSETS.courseCovers.computerNetworks;
  }

  if (
    combinedText.includes("operating") ||
    combinedText.includes("computer science") ||
    combinedText.includes("kernel") ||
    combinedText.includes("memory") ||
    combinedText.includes("systems")
  ) {
    return MEDIA_ASSETS.courseCovers.operatingSystems;
  }

  return MEDIA_ASSETS.courseCovers.defaultCover;
}

/**
 * Renders a real photographic <img> first and gracefully falls back to a styled
 * gradient monogram tile only if the URL is missing or fails to load (onError).
 */
export function SafeImage({
  src,
  alt = "",
  className = "",
  fallbackText = "LS",
  fallbackClassName = "",
  loading = "lazy",
  decoding = "async",
  ...restProps
}) {
  const [hasLoadError, setHasLoadError] = useState(false);

  useEffect(() => {
    setHasLoadError(false);
  }, [src]);

  if (!src || hasLoadError) {
    return createElement(
      "div",
      {
        role: "img",
        "aria-label": alt || fallbackText,
        className: `flex items-center justify-center bg-gradient-to-br from-light-primary to-light-secondary font-label font-semibold text-white select-none ${fallbackClassName || className}`,
      },
      fallbackText
    );
  }

  return createElement("img", {
    src,
    alt,
    loading,
    decoding,
    className,
    onError: () => setHasLoadError(true),
    ...restProps,
  });
}

export default MEDIA_ASSETS;
