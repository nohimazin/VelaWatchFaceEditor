/** Keep the document's meta description in sync with the active language. */
export function applyMetaDescription(content: string): void {
  if (typeof document === "undefined") return;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
  if (meta) {
    meta.content = content;
    return;
  }
  const created = document.createElement("meta");
  created.name = "description";
  created.content = content;
  document.head.appendChild(created);
}
