# 文档索引

本目录收录项目的技术规范、逆向研究记录与阶段性工作报告。

## 技术规范

| 文档 | 内容 |
| --- | --- |
| [architecture.zh-CN.md](./architecture.zh-CN.md) | 系统三层解耦与原生桥接架构 |
| [device-definition-spec.zh-CN.md](./device-definition-spec.zh-CN.md) | 16 款设备规约、能力收窄与扩展边界 |
| [format-definition-spec.zh-CN.md](./format-definition-spec.zh-CN.md) | manifest.xml 节点、属性规约与语义检查机制 |
| [manifest-xml-format.zh-CN.md](./manifest-xml-format.zh-CN.md) | 标签定义、坐标空间与表达式语法 |
| [resource-bin-format.zh-CN.md](./resource-bin-format.zh-CN.md) | resource.bin 二进制格式（0x30 头部、0x40 条目、32 字节对齐） |
| [image-encoding-research.zh-CN.md](./image-encoding-research.zh-CN.md) | WuQuant 调色板算法与无损图像存储方案 |

## 国际化（i18n）工作报告

[i18n/](./i18n/) 目录保存日语化设计、审计与验证阶段的历史报告，均为当时的快照，**不再随代码更新**。界面文案以 `src/app/i18n/locales/` 下的字典为准。

## 其他文档

- [../src/README.md](../src/README.md) —— 源码工程、开发调试与构建指南
- [../examples/](../examples/) —— 开箱即用的示例工程
