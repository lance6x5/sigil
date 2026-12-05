/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Drag and drop onto a zone. The zone is also a button or label elsewhere, so
// everything works from the keyboard too.

/**
 * @param {HTMLElement} zone
 * @param {(files: File[]) => void} onFiles
 */
export function bindDropZone(zone, onFiles) {
  for (const type of ["dragenter", "dragover"]) {
    zone.addEventListener(type, (event) => {
      event.preventDefault();
      zone.classList.add("is-over");
    });
  }
  zone.addEventListener("dragleave", (event) => {
    if (!(event.relatedTarget instanceof Node) || !zone.contains(event.relatedTarget)) zone.classList.remove("is-over");
  });
  zone.addEventListener("drop", (event) => {
    event.preventDefault();
    zone.classList.remove("is-over");
    onFiles(Array.from(event.dataTransfer?.files ?? []));
  });
}
