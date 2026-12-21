/**
 * @AUTHOR: Garima Mittal
 * @FILE: formatters.js
 * @RESPONSIBILITY: Provides clean display formatters for file sizes and timestamps across LearnSphere UI views.
 * @DEPENDENCIES: none
 */

export function formatFileSize(sizeBytes) {
  if (!sizeBytes || sizeBytes <= 0) {
    return "0 B";
  }
  const units = ["B", "KB", "MB", "GB"];
  const unitIndex = Math.min(
    Math.floor(Math.log(sizeBytes) / Math.log(1024)),
    units.length - 1
  );
  const scaledValue = sizeBytes / Math.pow(1024, unitIndex);
  return `${scaledValue.toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

export function formatShortDate(isoDateString) {
  if (!isoDateString) {
    return "—";
  }
  const parsedDate = new Date(isoDateString);
  if (Number.isNaN(parsedDate.getTime())) {
    return "—";
  }
  return parsedDate.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
