# 書体ファイル

| ファイル | 書体 | 範囲 | ライセンス | 入手元 |
|---|---|---|---|---|
| `Newsreader[opsz,wght].ttf` | Newsreader（可変 opsz 6–72・wght 200–800） | 全字形（正本） | SIL Open Font License 1.1 | 公式ロゴ・フォントパック v4 の `fonts/`（Google Fonts `google/fonts` の `ofl/newsreader/`） |
| `newsreader-latin-opsz-wght.woff2` | Newsreader（可変 opsz・wght） | Latin サブセット | SIL Open Font License 1.1 | 上の TTF から可変軸 opsz・wght を保ったまま WOFF2 化したサブセット |
| `space-grotesk-latin-wght.woff2` | Space Grotesk（可変 wght 400–700） | Latin サブセット | SIL Open Font License 1.1 | Google Fonts（`fonts.gstatic.com/s/spacegrotesk/v22/`） |

ライセンスの全文（Newsreader・Space Grotesk の OFL.txt）は [licenses.md](licenses.md) に収録しています。

2 つの WOFF2 ファイルは `brand/index.html` に base64 で埋め込まれており、オフライン閲覧時にも書体標本が代替書体に落ちない構成です。Noto Sans JP はファイルサイズが大きいため埋め込まず、閲覧環境の書体に任せています。
