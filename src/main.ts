/**
 * main.ts — G2 画像表示テストアプリ
 *
 * Even G2 グラスに画像を表示するための最小実装サンプル。
 * 試行錯誤で判明した「動作する」コンテナ構成を示すことが目的。
 *
 * ## G2 画像表示の重要ルール（はまりポイント）
 *
 * 1. containerTotalNum を必ずセット
 *    createStartUpPageContainer / rebuildPageContainer に渡す
 *    containerTotalNum はユニーク containerID の総数。省略すると invalid。
 *
 * 2. image コンテナ単独では create/rebuild できない
 *    imageObject のみを渡すと failed:1 (invalid) になる。
 *    必ず textObject か listObject と同時に渡すこと。
 *
 * 3. event capture 用テキストコンテナが必須
 *    isEventCapture:1 の全画面テキスト（content:' '）を containerID=1 に配置する。
 *    これがないと create が invalid になる。
 *
 * 4. テキストコンテナに borderWidth / borderColor を設定しない
 *    設定すると invalid になるケースがある（少なくとも image と組み合わせる場合）。
 *
 * 5. image コンテナはフルスクリーン(576×288)不可
 *    部分サイズ（例: 200×100）にすること。
 *    フルサイズにすると failed:1 になる。
 *
 * 6. imageData は PNG バイト列を渡す
 *    生ピクセルデータ（RGBA / RGB / Gray8）は imageException や
 *    imageSizeInvalid になる。canvas.toBlob('image/png') で得た
 *    PNG ファイルのバイト列を Array.from(Uint8Array) で渡す。
 *    ホスト（Even App）側が PNG をデコードして gray4 変換する。
 */

import {
  initBridge,
  CreateStartUpPageContainer,
  ImageContainerProperty,
  TextContainerProperty,
  ImageRawDataUpdate,
  ImageRawDataUpdateResult,
  StartUpPageCreateResult,
  G2_WIDTH,
  G2_HEIGHT,
} from './bridge';

// ---- レイアウト定数 ----

const DISPLAY_W = G2_WIDTH;   // 576px
const DISPLAY_H = G2_HEIGHT;  // 288px

/**
 * 画像コンテナのサイズ・位置。
 * フルスクリーン(576×288)にすると invalid になるため部分サイズにする。
 * 参考: pong-even-g2 が 200×100 で動作確認済み。
 */
const IMG_W = 200;
const IMG_H = 100;
const IMG_X = Math.floor((DISPLAY_W - IMG_W) / 2); // 水平中央: 188px
const IMG_Y = 70;                                    // 上端から 70px

// ---- テストパターン描画関数 ----
// いずれも IMG_W × IMG_H の CanvasRenderingContext2D に描画する

/** 黒→白→黒の斜めグラデーション */
function drawGradient(ctx: CanvasRenderingContext2D): void {
  const grad = ctx.createLinearGradient(0, 0, IMG_W, IMG_H);
  grad.addColorStop(0, '#000');
  grad.addColorStop(0.5, '#fff');
  grad.addColorStop(1, '#000');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, IMG_W, IMG_H);
}

/** 20×20 の白黒チェッカーボード */
function drawCheckerboard(ctx: CanvasRenderingContext2D): void {
  const size = 20;
  for (let y = 0; y < IMG_H; y += size) {
    for (let x = 0; x < IMG_W; x += size) {
      ctx.fillStyle = ((x / size + y / size) % 2 === 0) ? '#fff' : '#000';
      ctx.fillRect(x, y, size, size);
    }
  }
}

/** テキスト描画（G2 グレースケール表示でのフォント確認用） */
function drawText(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, IMG_W, IMG_H);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 28px monospace';
  ctx.fillText('EVEN G2', IMG_W / 2, IMG_H / 2 - 12);
  ctx.font = '16px monospace';
  ctx.fillText('IMAGE TEST', IMG_W / 2, IMG_H / 2 + 16);
}

/** 同心円（明暗コントラストのテスト） */
function drawConcentricCircles(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, IMG_W, IMG_H);
  const cx = IMG_W / 2;
  const cy = IMG_H / 2;
  for (let r = Math.max(IMG_W, IMG_H); r > 0; r -= 16) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = (Math.floor(r / 16) % 2 === 0) ? '#fff' : '#000';
    ctx.fill();
  }
}

/** 全白（最大輝度確認） */
function drawWhite(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, IMG_W, IMG_H);
}

/** 全黒（最小輝度確認） */
function drawBlack(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, IMG_W, IMG_H);
}

/** パターン名 → 描画関数のマップ */
const PATTERNS: Record<string, (ctx: CanvasRenderingContext2D) => void> = {
  gradient: drawGradient,
  checker:  drawCheckerboard,
  text:     drawText,
  circles:  drawConcentricCircles,
  white:    drawWhite,
  black:    drawBlack,
};

// ---- エントリポイント ----

async function main(): Promise<void> {
  const statusEl = document.getElementById('status')!;
  const resultEl = document.getElementById('result')!;
  const canvas   = document.getElementById('preview') as HTMLCanvasElement;
  const sendBtn  = document.getElementById('btn-send') as HTMLButtonElement;

  // canvas を画像コンテナと同じサイズに設定
  canvas.width  = IMG_W;
  canvas.height = IMG_H;
  const ctx = canvas.getContext('2d')!;

  statusEl.textContent = '接続中...';

  // ブリッジ初期化（iPad: 実機 / Mac: モック）
  const { bridge, isMock } = await initBridge();
  statusEl.textContent = isMock ? '[mock] Mac ブラウザ' : '[real] G2 接続済み';
  statusEl.style.color  = isMock ? '#f90' : '#0f0';

  // -------------------------------------------------------------------
  // コンテナ作成
  //
  // 動作する構成（実機検証済み）:
  //   containerTotalNum: 3
  //   textObject[0]: containerID=1  全画面 event capture（必須）
  //   imageObject[0]: containerID=2 部分サイズ画像
  //   textObject[1]: containerID=3  画像の下の情報テキスト
  //
  // containerID は 1,2,3 の 3 つ → containerTotalNum=3
  // -------------------------------------------------------------------
  const createResult = await bridge.createStartUpPageContainer(
    new CreateStartUpPageContainer({
      containerTotalNum: 3,
      textObject: [
        /**
         * event capture コンテナ（containerID=1）
         * G2 のタッチ/スクロール操作を受け取るために全画面に配置する。
         * content は空白 1 文字（空文字列だと動作しない可能性がある）。
         * borderWidth / borderColor は設定しないこと（invalid になる）。
         */
        new TextContainerProperty({
          containerID:   1,
          containerName: 'evt',
          content:       ' ',
          xPosition:     0,
          yPosition:     0,
          width:         DISPLAY_W,
          height:        DISPLAY_H,
          isEventCapture: 1,
          paddingLength:  0,
        }),
        /**
         * 情報テキストコンテナ（containerID=3）
         * 画像の真下に配置。画像の高さ分だけ y をずらす。
         */
        new TextContainerProperty({
          containerID:   3,
          containerName: 'info',
          content:       '送信ボタンを押してください',
          xPosition:     0,
          yPosition:     IMG_Y + IMG_H + 15,
          width:         DISPLAY_W,
          height:        DISPLAY_H - (IMG_Y + IMG_H + 15),
          isEventCapture: 0,
          paddingLength:  0,
        }),
      ],
      imageObject: [
        /**
         * 画像コンテナ（containerID=2）
         * フルスクリーン(576×288)にすると invalid になるため部分サイズ。
         * xPosition を中央揃えにしている。
         */
        new ImageContainerProperty({
          containerID:   2,
          containerName: 'img',
          xPosition:     IMG_X,
          yPosition:     IMG_Y,
          width:         IMG_W,
          height:        IMG_H,
        }),
      ],
    })
  );

  resultEl.textContent = `create: ${
    createResult === StartUpPageCreateResult.success ? 'OK' : 'failed:' + createResult
  }`;
  resultEl.style.color = createResult === StartUpPageCreateResult.success ? '#0f0' : '#f00';

  // ---- パターン選択 ----

  let currentPattern = 'gradient';

  document.querySelectorAll<HTMLButtonElement>('[data-pattern]').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentPattern = btn.dataset.pattern!;
      redraw();
    });
  });

  function redraw(): void {
    PATTERNS[currentPattern]?.(ctx);
  }

  redraw(); // 初回描画

  // ---- 送信ボタン ----

  sendBtn.addEventListener('click', async () => {
    sendBtn.disabled = true;
    resultEl.textContent = '送信中...';
    resultEl.style.color = '#fff';

    /**
     * canvas の内容を PNG バイト列に変換する。
     *
     * NG: 生ピクセルデータ（getImageData → RGBA/RGB/Gray8）を渡すと
     *     imageException や imageSizeInvalid になる。
     * OK: PNG ファイルのバイト列を Array<number> で渡す。
     *     ホスト（Even App）が PNG をデコードして gray4 変換する。
     */
    const pngBytes = await new Promise<number[]>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (!blob) { reject(new Error('canvas.toBlob failed')); return; }
        blob.arrayBuffer()
          .then((buf) => resolve(Array.from(new Uint8Array(buf))))
          .catch(reject);
      }, 'image/png');
    });

    const res = await bridge.updateImageRawData(
      new ImageRawDataUpdate({
        containerID:   2,
        containerName: 'img',
        imageData:     pngBytes,
      })
    );

    resultEl.textContent = `結果: ${res}`;
    resultEl.style.color = (res === ImageRawDataUpdateResult.success) ? '#0f0' : '#f00';
    sendBtn.disabled = false;
  });
}

main().catch((e) => {
  const el = document.getElementById('status');
  if (el) {
    el.textContent = `起動失敗: ${e instanceof Error ? e.message : String(e)}`;
    el.style.color = '#f00';
  }
});
