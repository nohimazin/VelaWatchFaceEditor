import { describe, expect, it } from "vitest";
import {
  formatBinaryFileSize,
  formatKilobyteSize,
  formatLocaleDecimal,
} from "./format";

describe("formatLocaleDecimal", () => {
  it("固定小数桁を言語に合わせて整形する", () => {
    expect(formatLocaleDecimal(49.8574, "zh-CN", 2)).toBe("49.86");
    expect(formatLocaleDecimal(1234.5, "ja-JP", 1)).toBe("1,234.5");
    expect(formatLocaleDecimal(1, "ja-JP", 2)).toBe("1.00");
  });
});

describe("formatBinaryFileSize", () => {
  it("1024 未満は B のまま返す", () => {
    expect(formatBinaryFileSize(0, "ja-JP")).toBe("0 B");
    expect(formatBinaryFileSize(1023, "zh-CN")).toBe("1023 B");
  });

  it("KB / MB / GB へ自動で単位を切り替える", () => {
    expect(formatBinaryFileSize(1024, "ja-JP")).toBe("1.0 KB");
    expect(formatBinaryFileSize(1024 ** 2, "ja-JP")).toBe("1.0 MB");
    expect(formatBinaryFileSize(1024 ** 3, "ja-JP")).toBe("1.0 GB");
  });

  it("小数桁を指定できる", () => {
    expect(formatBinaryFileSize(1536, "zh-CN", 2)).toBe("1.50 KB");
  });
});

describe("formatKilobyteSize", () => {
  it("常に KB 表記で返す", () => {
    expect(formatKilobyteSize(512, "ja-JP")).toBe("0.5 KB");
    expect(formatKilobyteSize(51054, "zh-CN", 2)).toBe("49.86 KB");
  });
});
