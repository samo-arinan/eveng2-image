# eveng2-image

Even G2 スマートグラスに画像を表示する最小サンプル実装。

Even Hub SDK (`@evenrealities/even_hub_sdk`) を使って G2 グラスのディスプレイに PNG 画像を送信する方法を示す。

## 動作確認済みのコンテナ構成

G2 への画像表示には複数のはまりポイントがある。このサンプルは試行錯誤の末に動作した構成を示す。

### ルール

| # | ルール | 破ったときのエラー |
|---|--------|-------------------|
| 1 | `containerTotalNum` を必ずセット | `failed:1` (invalid) |
| 2 | image コンテナ単独で create/rebuild しない（text か list と同時に渡す） | `failed:1` |
| 3 | `isEventCapture:1` の全画面テキストコンテナを containerID=1 に置く | `failed:1` |
| 4 | テキストコンテナに `borderWidth` / `borderColor` を設定しない | `failed:1` |
| 5 | image コンテナをフルスクリーン (576×288) にしない（部分サイズにする） | `failed:1` |
| 6 | `imageData` に PNG バイト列を渡す（生ピクセルは NG） | `imageException` |

### 動作するコンテナ構成

```
containerTotalNum: 3
├── textObject[0]  containerID=1  全画面 event capture（isEventCapture=1）
├── imageObject[0] containerID=2  部分サイズ画像（例: 200×100）
└── textObject[1]  containerID=3  画像の下の情報テキスト
```

## セットアップ

```bash
npm install
npm run build
```

## 実機での実行

iPad と Mac が同じ Tailscale ネットワークにいる前提。

```bash
# 1. ビルド済みファイルを配信
npm run serve

# 2. QR コード生成（Tailscale IP を環境変数で渡す）
TAILSCALE_IP=100.x.x.x npm run qr

# 3. iPad の Even Hub アプリで QR をスキャン
```

## Mac ブラウザでの動作確認

```bash
npm run dev
```

モックブリッジが使われるため G2 なしで UI を確認できる。
送信操作のログはブラウザのコンソールに出る。

## ファイル構成

```
src/
  bridge.ts  Even Hub SDK ラッパー（実機/モック切り替え）
  main.ts    アプリ本体（コンテナ作成・画像送信）
index.html   UI
```

## 参考

- [pong-even-g2](https://github.com/nickustinov/pong-even-g2) — image コンテナを使った動作例
- [Even Hub Developer Portal](https://evenhub.evenrealities.com/)
