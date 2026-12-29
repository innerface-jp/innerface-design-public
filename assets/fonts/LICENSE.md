# 書体ファイル

| ファイル | 書体 | 範囲 | ライセンス | 入手元 |
|---|---|---|---|---|
| `Newsreader[opsz,wght].ttf` | Newsreader(可変 opsz 6–72・wght 200–800) | 全字形(正本) | SIL Open Font License 1.1 | 公式ロゴ・フォントパック v4 の `fonts/`(Google Fonts `google/fonts` の `ofl/newsreader/`) |
| `newsreader-latin-opsz-wght.woff2` | Newsreader(可変 opsz・wght) | Latin サブセット | SIL Open Font License 1.1 | 上の TTF から `pyftsubset` で作成(`--unicodes` は `scripts/build-brand-system.mjs` の `LATIN`、`--flavor=woff2`、`--layout-features='*'`。可変軸 opsz・wght は残す) |
| `space-grotesk-latin-wght.woff2` | Space Grotesk(可変 wght 400–700) | Latin サブセット | SIL Open Font License 1.1 | Google Fonts(`fonts.gstatic.com/s/spacegrotesk/v22/`) |

ライセンスの全文(Newsreader・Space Grotesk の OFL.txt)は `licenses.md` にあります。

`scripts/build-brand-system.mjs` が 2 つの woff2 を base64 で `brand/index.html` に埋め込み、`file://` でも書体標本が代替書体に落ちないようにします。Noto Sans JP はサイズが大きいため埋め込まず、閲覧環境の書体に任せます。

woff2 の作り直し:

```sh
uv run --with fonttools --with brotli pyftsubset "Newsreader[opsz,wght].ttf" --unicodes="<LATIN の値>" --flavor=woff2 --layout-features='*' --output-file=newsreader-latin-opsz-wght.woff2
```
