import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DATA_SOURCE_LABELS, type DataSourceId } from "../device-definition/dataSourceLabels";
import {
  getTranslation,
  interpolate,
  t,
  translateCategory,
  translateDataSource,
  translateDataSourceUnknown,
  translateOr,
} from "./index";
import { useLanguageStore } from "./languageStore";
import { jaJP } from "./locales/ja-JP";
import { zhCN } from "./locales/zh-CN";
import type { DataSourceKeysAssertion, CategoryId } from "./dataSourceTranslations";
import type { TranslationKey } from "./translationKeys";
import type { Language } from "./types";

// 型レベルの表明。`@ts-expect-error` ではなく Equal で正例・負例を検査する。
type Equal<X, Y> =
  (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2)
    ? true
    : false;
type Expect<T extends true> = T;

export type LanguageIsExact = Expect<Equal<Language, "ja-JP" | "zh-CN">>;
export type TranslationKeyContainsSave = Expect<
  Equal<Extract<TranslationKey, "common.save">, "common.save">
>;
export type TranslationKeyRejectsUnknown = Expect<
  Equal<Extract<TranslationKey, "common.__missing__">, never>
>;
export type AllDataSourceKeysTranslated = Expect<Equal<DataSourceKeysAssertion, never>>;

function flattenKeys(node: unknown, prefix = ""): string[] {
  if (typeof node !== "object" || node === null) return [prefix];
  return Object.entries(node).flatMap(([key, value]) =>
    flattenKeys(value, prefix ? `${prefix}.${key}` : key),
  );
}

function placeholderNames(value: string): string[] {
  return [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
}

const jaKeys = flattenKeys(jaJP).sort();
const zhKeys = flattenKeys(zhCN).sort();

const dataSourceIds = Object.keys(DATA_SOURCE_LABELS) as DataSourceId[];

function categoryOf(id: DataSourceId): CategoryId {
  if (id.startsWith("health")) return "health";
  if (id.startsWith("time") || id.startsWith("date")) return "time";
  if (id.startsWith("weather")) return "weather";
  return "system";
}

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("locale dictionaries", () => {
  it("ja-JP 与 zh-CN 的键结构完全一致", () => {
    expect(zhKeys).toEqual(jaKeys);
    expect(new Set(jaKeys).size).toBe(jaKeys.length);
  });

  it("字典键总数为 1292，且各命名空间数量符合设计", () => {
    expect(jaKeys).toHaveLength(1292);
    expect(Object.keys(jaJP)).toHaveLength(22);
    expect(Object.keys(jaJP.dataSource)).toHaveLength(166);
    expect(Object.keys(jaJP.metrics.category)).toHaveLength(4);
    expect(flattenKeys(jaJP.diagnostics)).toHaveLength(87);

    const diagnosticsUiKeys = new Set([
      "title",
      "close",
      "resize",
      "jump",
      "passed",
      "passedHint",
      "empty",
      "severity",
    ]);
    const diagnosticCodes = Object.keys(jaJP.diagnostics).filter(
      (key) => !diagnosticsUiKeys.has(key),
    );
    expect(diagnosticCodes).toHaveLength(77);
  });

  it("所有叶子值均为字符串，且仅 common.emptyText 为有意空字符串", () => {
    for (const key of jaKeys) {
      expect(typeof getTranslation(jaJP, key)).toBe("string");
      expect(typeof getTranslation(zhCN, key)).toBe("string");
    }

    const emptyJa = jaKeys.filter((key) => getTranslation(jaJP, key) === "");
    const emptyZh = jaKeys.filter((key) => getTranslation(zhCN, key) === "");
    expect(emptyJa).toEqual(["common.emptyText"]);
    expect(emptyZh).toEqual(["common.emptyText"]);
  });

  it("日文与中文的插值占位符一致", () => {
    for (const key of jaKeys) {
      const ja = getTranslation(jaJP, key) ?? "";
      const zh = getTranslation(zhCN, key) ?? "";
      expect(placeholderNames(ja)).toEqual(placeholderNames(zh));
    }
  });

  it("日文词典不包含简体中文专用字符", () => {
    const simplifiedOnly =
      "这们个为发时间开关设备图标资据显编辑删复导错项预览选择应销统计压缩转换读写汉钟盘电话态价值处变种类风气候题确质页级节视击顺网线连结续";
    const offenders = jaKeys.filter((key) =>
      [...(getTranslation(jaJP, key) ?? "")].some((char) => simplifiedOnly.includes(char)),
    );
    expect(offenders).toEqual([]);
  });

  it("中文词典不包含日文假名", () => {
    const kana = /[\u3040-\u30ff]/;
    const offenders = jaKeys.filter((key) => kana.test(getTranslation(zhCN, key) ?? ""));
    expect(offenders).toEqual([]);
  });

  it("不包含 TODO、仮訳、未翻訳 等占位标记", () => {
    const markers = /TODO|FIXME|仮訳|未翻訳|待翻译/;
    const offenders = jaKeys.filter(
      (key) =>
        markers.test(getTranslation(jaJP, key) ?? "") ||
        markers.test(getTranslation(zhCN, key) ?? ""),
    );
    expect(offenders).toEqual([]);
  });
});

describe("data source translations", () => {
  it("包含 166 个数据源，分类数量为 time 57 / health 56 / weather 43 / system 10", () => {
    expect(dataSourceIds).toHaveLength(166);

    const counts: Record<CategoryId, number> = { health: 0, time: 0, weather: 0, system: 0 };
    for (const id of dataSourceIds) counts[categoryOf(id)] += 1;

    expect(counts).toEqual({ health: 56, time: 57, weather: 43, system: 10 });
  });

  it("ID 集合与现有 DATA_SOURCE_LABELS 完全一致", () => {
    expect([...dataSourceIds].sort()).toEqual(
      Object.keys(jaJP.dataSource).sort(),
    );
  });

  it("中文数据源译文与现有标签完全一致", () => {
    for (const id of dataSourceIds) {
      expect(zhCN.dataSource[id]).toBe(DATA_SOURCE_LABELS[id]);
    }
  });

  it("translateDataSource 按当前语言返回译文", () => {
    useLanguageStore.setState({ language: "ja-JP" });
    expect(translateDataSource("timeHour")).toBe("時");

    useLanguageStore.setState({ language: "zh-CN" });
    expect(translateDataSource("timeHour")).toBe("小时");
  });

  it("translateDataSourceUnknown 已知 ID 翻译，未知 ID 原样返回", () => {
    useLanguageStore.setState({ language: "ja-JP" });
    expect(translateDataSourceUnknown("dateYear")).toBe("年");
    expect(translateDataSourceUnknown("__unknown__")).toBe("__unknown__");
  });

  it("translateCategory 翻译 4 个分类", () => {
    useLanguageStore.setState({ language: "ja-JP" });
    expect(translateCategory("health")).toBe("健康・運動");
    expect(translateCategory("time")).toBe("時刻・日付");
    expect(translateCategory("weather")).toBe("天気・環境");
    expect(translateCategory("system")).toBe("システム状態");

    useLanguageStore.setState({ language: "zh-CN" });
    expect(translateCategory("health")).toBe("健康与运动");
    expect(translateCategory("time")).toBe("时间与日期");
    expect(translateCategory("weather")).toBe("天气与环境");
    expect(translateCategory("system")).toBe("系统状态");
  });
});

describe("t / translateOr / interpolate", () => {
  beforeEach(() => {
    useLanguageStore.setState({ language: "ja-JP" });
  });

  it("t 从当前语言读取译文", () => {
    expect(t("common.cancel")).toBe("キャンセル");
    useLanguageStore.setState({ language: "zh-CN" });
    expect(t("common.cancel")).toBe("取消");
  });

  it("t 支持参数插值，包括 0 和 false", () => {
    expect(t("app.titleWithVersion", { version: "1.2.3" })).toBe(
      "Vela 文字盤エディター v1.2.3",
    );
    expect(interpolate("{a}/{b}/{c}", { a: 0, b: false, c: "" })).toBe("0/false/");
  });

  it("未指定的占位符保留，多余参数被忽略", () => {
    expect(interpolate("{a}-{b}", { a: "x", extra: "y" })).toBe("x-{b}");
    expect(interpolate("plain", { a: 1 })).toBe("plain");
    expect(interpolate("", { a: 1 })).toBe("");
  });

  it("translateOr 在键未定义或不存在时返回 fallback", () => {
    expect(translateOr(undefined, "fallback")).toBe("fallback");
    expect(
      translateOr("common.__missing_fallback__" as TranslationKey, "fallback"),
    ).toBe("fallback");
  });

  it("translateOr 对空字符串译文返回空字符串", () => {
    expect(translateOr("common.emptyText", "fallback")).toBe("");
  });

  it("t 对未定义键返回 [key]", () => {
    expect(t("common.__missing_return__" as TranslationKey)).toBe(
      "[common.__missing_return__]",
    );
  });

  it("缺失翻译的开发警告只出现一次", () => {
    const warn = vi.mocked(console.warn);
    const key = "common.__missing_warn_once__" as TranslationKey;
    t(key);
    t(key);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("getTranslation 不返回原型链上的值", () => {
    expect(getTranslation(jaJP, "common.toString")).toBeUndefined();
    expect(getTranslation(jaJP, "constructor")).toBeUndefined();
    expect(getTranslation(jaJP, "common.save.extra")).toBeUndefined();
  });
});
