# 高解像度 3 世界変換鎖刷版（`assets/specimens/plates/`）

v18 机上写真・3 世界変換鎖の正本昇格刷版 3 種です。いずれも **2380×1142 px・8bit グレースケール濃度版**（`0` = 紙地、`255` = 層顔料）で格納しています。

| ファイル | 世界 | 寸法・形式 | 用途 |
|---|---|---|---|
| `main_visual_plate_real.png` | Step 1 · Real | 2380×1142・8bit Grayscale | 1920px 全面背景・LP・スライドへ層紙地×層顔料で刷る刷版 |
| `main_visual_plate_llm.png` | Step 2 · LLM | 2380×1142・8bit Grayscale | 同上（トークン化中間層） |
| `main_visual_plate_dellm.png` | Step 3 · DeLLM | 2380×1142・8bit Grayscale | 同上（1 本ペン二値ハッチング） |

合成時は `paper * (1 - cov) + ink_grain * cov`（`cov = plate / 255`）で層 B（`#F2F7F5` × `#055134`）または層 A（`#F3F6FA` × `#133F95`）へ刷ってください。既存 JPEG 標本（`assets/specimens/v18_*.jpg`）はそのまま維持しています。
