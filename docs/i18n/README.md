# 国际化（i18n）工作报告

本目录保存 ja-JP / zh-CN 多语言支持过程中的设计、审计与验证报告，原文为日语。

> ⚠️ 这些文档是阶段性工作快照，记录当时的 HEAD、改动范围与验证结论，**不会随代码演进同步更新**。
> 当前界面文案与键位以 `src/app/i18n/locales/` 下的字典和 `dictionaries.test.ts` 的键位一致性测试为准。

## 设计报告

| 文档 | 内容 |
| --- | --- |
| [i18n_detailed_design_report_v2.md](./i18n_detailed_design_report_v2.md) | 详细设计（目录结构、状态管理、字典规范、持久化） |
| [i18n_detailed_design_report_v3.md](./i18n_detailed_design_report_v3.md) | 设计修正版（API 一致性、类型定义、Zustand 5 适配） |
| [i18n_detailed_design_report_v4.md](./i18n_detailed_design_report_v4.md) | 设计修正版（类型安全、翻译键、保存策略、数据源覆盖） |
| [i18n_detailed_design_report_v5.md](./i18n_detailed_design_report_v5.md) | **最终确认版**（类型定义细化、166 个数据源、翻译内容与 API 复核） |
| [i18n_v4_review_extract.md](./i18n_v4_review_extract.md) | v4 设计评审用的摘录（TranslationKey 等类型定义） |

## 清单与审计

| 文档 | 内容 |
| --- | --- |
| [i18n_diagnostic_inventory.md](./i18n_diagnostic_inventory.md) | 诊断代码清单（只读调查） |
| [i18n_dialog_inventory.md](./i18n_dialog_inventory.md) | 对话框清单与 DialogManager API 规格 |
| [i18n_part4_completion_audit.md](./i18n_part4_completion_audit.md) | 第 4 阶段完成度审计 |
| [i18n_part4_remaining_ui_audit.md](./i18n_part4_remaining_ui_audit.md) | 剩余 UI 文案审计 |
| [i18n_part4_remaining_ui_audit_2026-11-30.md](./i18n_part4_remaining_ui_audit_2026-11-30.md) | 剩余 UI 文案复审计（2026-11-30） |

## 验证与交接

| 文档 | 内容 |
| --- | --- |
| [i18n_part4_final_validation_report.md](./i18n_part4_final_validation_report.md) | 第 4 阶段最终验证报告 |
| [i18n_part4_runtime_validation_supplement.md](./i18n_part4_runtime_validation_supplement.md) | 运行时验证补充 |
| [i18n_part4_environment_validation_supplement.md](./i18n_part4_environment_validation_supplement.md) | 环境与原生功能（Tauri / OS）验证补充 |
| [i18n_part4_precommit_validation_report.md](./i18n_part4_precommit_validation_report.md) | 提交前全量验证报告 |
| [i18n_part4_git_handoff_report.md](./i18n_part4_git_handoff_report.md) | 未提交改动的 Git diff 审计与交接报告 |
