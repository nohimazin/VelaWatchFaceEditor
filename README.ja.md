# Vela ウォッチフェイスエディター (VelaWatchFaceEditor)

<p align="center">
  <strong>VelaOS ウェアラブルデバイス向けのウォッチフェイスエディター</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19.0-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Tauri-2.0-FFC131?style=flat-square&logo=tauri&logoColor=black" alt="Tauri 2.0" />
  <img src="https://img.shields.io/badge/Vite-6.x-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 6" />
  <img src="https://img.shields.io/badge/Platform-Web%20%7C%20Windows%20Desktop-brightgreen?style=flat-square" alt="Platform" />
  <img src="https://img.shields.io/badge/License-GPL--3.0-blue?style=flat-square" alt="License: GPL-3.0" />
</p>

<p align="center">
  <img src="./screenshot.png" alt="Vela ウォッチフェイスエディターの画面プレビュー" width="100%" />
</p>

<p align="center">
  <a href="./README.md">简体中文</a> | <strong>日本語</strong>
</p>

---

## ⚠️ 既知の問題 (Known Issues)

> ### **現在、実機でのテスト・検証は【Redmi Watch 6】でのみ完了しています！**
>
>
> - 📱 **作者が所持しているのは Redmi Watch 6 のみ**：レイアウト設計、プロパティ設定、Web Worker コンパイルから `.bin` の実機取り込みまでの一連の流れは、**現時点で Redmi Watch 6 でのみ完全なテストと実機検証を通過しています**。
> - 🔍 **その他の機種の互換性はご自身でご確認ください**：プロジェクトに同梱されている他の 15 機種以上（Xiaomi Watch S シリーズ、Xiaomi Smart Band 8/9/10 シリーズ、Redmi Watch 3/4/5 シリーズなど）の仕様定義は、公式公開サンプルからの逆解析に基づく推定であり、**実機への書き込みによる個別検証は行っていません**。機種ごとにファームウェアのバージョンや描画実装が微妙に異なる可能性があるため、**実際の互換性はユーザーご自身で試してご確認ください**。

---

## 💡 サンプルプロジェクト (Examples)

[`examples/`](./examples) ディレクトリには、すぐに使えるサンプルプロジェクトが用意されており、2 つのプロジェクト方式（純粋な XML 宣言型と Lua スクリプト駆動型）を示しています。

- 📱 **[`Simple`](./examples/Simple) —— 定番のフル機能デジタルウォッチフェイス（XML 宣言型）**
  - **技術方式**：純粋な XML 設定駆動（`manifest.xml` と組み込みウィジェットを使用し、Lua スクリプトなし）。
  - **対象デバイス**：Redmi Watch 6（432×514）。
  - **主な内容**：
    - **基本時計とカレンダー**：大きめの時・分数字、中国語の月日、曜日の漢字画像配列（`ImageArray`）。
    - **システム・ヘルスデータ**：歩数、リアルタイム心拍数、睡眠時間、多段階バッテリーアイコン、天気状態と気温。
    - **Flex フレキシブルレイアウト**：`Widget` の Flexbox コンテナ属性（`flex_direction`、`justify_content`、`align_items`、`gap` など）で見やすく整ったレイアウトを実現。
    - **アプリへのショートカット遷移**：`jumpApp` でタッチ操作を設定し、タップで時計内蔵アプリ（ワークアウト、設定、天気、カレンダー、心拍数、睡眠など）へ直接移動。
  - **用途**：Vela ウォッチフェイスの基本的な XML ノード仕様、データソース（`DataItemImageNumber` / `DataItemImageValues`）のバインド、レイアウト手法を学ぶための入門リファレンス。

- ⚡ **[`FLUX`](./examples/FLUX) —— 流体オーバーフロー演出のウォッチフェイス（LVGL + Lua スクリプト駆動型）**
  - **技術方式**：Lua スクリプト駆動（LVGL レンダリングエンジンと `dataman` データバスを使用）。
  - **対象デバイス**：Redmi Watch 6（432×514）。
  - **主な内容**：
    - **液体が満ちる秒針演出**：Apple Watch Flux のような液体オーバーフローの見た目を再現。下層のベースと上層の消去レイヤーの二重クリップにより、秒数に応じて 60 FPS の滑らかな高さ消去アニメーションを駆動。
    - **黄金比による動的な色の組み合わせ**：黄金比の色相ステップ（137.75°）を採用し、1 日 1440 分の毎分ごとに最適なコントラスト色を生成。深夜に完全に循環。
    - **徹底した性能最適化と 0 GC**：アニメーションとデータ更新の全経路で実行時の一時メモリ確保を 0 に抑え、組み込み環境での GC による停止やフレーム落ちを回避。2 系統のクロックのコールドスタート時の原子的な整合と、RLE 圧縮形式の字形テクスチャに対応。
  - **用途**：Vela ウォッチフェイスの Lua スクリプト、LVGL ウィジェットとアニメーション（`Anim`）体系、`dataman` ハードウェアデータ購読、Q24.8 固定小数点解析を学ぶ上級者向けのサンプル。

---

## 📚 技術仕様とプロジェクトドキュメント

> ⚠️ **重要な注意**：以下の各技術仕様、パケットプロトコル、XML 意味解析ドキュメントは、**いずれも公開サンプルとファームウェアを基に、AI の支援によるリバースエンジニアリングと推定分析を取りまとめたものであり、小米（Xiaomi）公式の正式ドキュメントではありません**。技術学習、リバースエンジニアリング研究、コミュニティ開発の参考としてのみご利用ください。

- 🛠️ **[ソースコードとビルドガイド（中国語）](./src/README.md)**：開発・デバッグ、Tauri デスクトップ版のポータブルビルド、スクリプトの使い方、16 機種のデバイス一覧；
- 🗂️ **[ドキュメント索引（中国語）](./docs/README.md)**：技術仕様と過去の作業レポートの全体案内；

- 📐 **[システムアーキテクチャとレイヤー境界（中国語）](./docs/architecture.zh-CN.md)**：3 層の疎結合設計とネイティブブリッジ構成；
- 📱 **[デバイス定義仕様（中国語）](./docs/device-definition-spec.zh-CN.md)**：16 機種の仕様、機能の絞り込みと拡張範囲；
- 📋 **[manifest.xml 形式定義仕様（中国語）](./docs/format-definition-spec.zh-CN.md)**：XML ノード、属性仕様、意味チェックの仕組み；
- 📜 **[manifest.xml 形式解析仕様（中国語）](./docs/manifest-xml-format.zh-CN.md)**：タグ定義、座標空間、式構文；
- 📦 **[resource.bin バイナリ形式仕様（中国語）](./docs/resource-bin-format.zh-CN.md)**：0x30 ヘッダー、0x40 エントリ、32 バイト境界揃えの仕組み；
- 🖼️ **[画像エンコードと量子化の研究（中国語）](./docs/image-encoding-research.zh-CN.md)**：WuQuant パレットアルゴリズムとロスレス画像保存方式；
- 🌐 **[国際化（i18n）作業レポート（日本語）](./docs/i18n/README.md)**：日本語化の設計、監査、検証フェーズの履歴。

---

## 📄 ライセンスと免責事項

- 本プロジェクトは **[GNU General Public License v3.0 (GPL-3.0)](./LICENSE)** に基づいて公開されています。
  - 誰でも自由に本プロジェクトのソースコードを取得、使用、改変できます；
  - **伝播的制約 (Copyleft)**：本プロジェクトをベースにした二次開発、機能改変、派生作品、コンパイル済み配布物は、**すべて同様に GPL-3.0 に従ってソースコード全体を公開しなければならず**、本プロジェクトのコアロジックをクローズドソース化したり、私的な商用クローズドソフトウェアへ転用したりすることは禁止されています。
- **免責事項**：本プロジェクトは第三者のリバースエンジニアリングによるウォッチフェイス作成ツールであり、個人の学習および技術交流のみを目的としています。本プロジェクトは小米グループ（Xiaomi Corporation）とは公式な所属関係も商業的な関連もありません。「Xiaomi」「Redmi」「Vela」などの商標の権利は各権利者に帰属します。
