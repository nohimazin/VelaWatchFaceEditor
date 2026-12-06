import { afterEach, describe, expect, it } from "vitest";
import { applyMetaDescription } from "./documentMeta";

function removeDescriptionMeta(): void {
  document.querySelectorAll('meta[name="description"]').forEach((meta) => meta.remove());
}

describe("applyMetaDescription", () => {
  afterEach(() => {
    removeDescriptionMeta();
  });

  it("既存の meta description を更新する", () => {
    const meta = document.createElement("meta");
    meta.name = "description";
    meta.content = "initial";
    document.head.appendChild(meta);

    applyMetaDescription("updated");

    expect(document.querySelector('meta[name="description"]')?.getAttribute("content")).toBe("updated");
    expect(document.querySelectorAll('meta[name="description"]')).toHaveLength(1);
  });

  it("meta description が無ければ新規作成する", () => {
    removeDescriptionMeta();

    applyMetaDescription("created");

    const meta = document.querySelector('meta[name="description"]');
    expect(meta).not.toBeNull();
    expect(meta?.getAttribute("content")).toBe("created");
  });
});
