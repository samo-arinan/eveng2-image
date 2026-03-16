/**
 * bridge.ts — Even Hub SDK のラッパー
 *
 * 責務:
 *   - iPad WebView 上で動く実 SDK ブリッジと、Mac ブラウザ開発用の
 *     モックブリッジを同じ `Bridge` インターフェースで切り替える
 *   - 呼び出し側は isMock フラグを見て UI 表示を変えるだけでよい
 *
 * 実機 vs モック判定:
 *   waitForEvenAppBridge() は iPad の Even App WebView 内でのみ成功する。
 *   Mac ブラウザでは reject されるため catch して MockBridge を返す。
 */

import {
  waitForEvenAppBridge,
  EvenAppBridge,
  CreateStartUpPageContainer,
  RebuildPageContainer,
  ImageContainerProperty,
  TextContainerProperty,
  ImageRawDataUpdate,
  ImageRawDataUpdateResult,
  StartUpPageCreateResult,
} from '@evenrealities/even_hub_sdk';

// SDK の型を再エクスポートして呼び出し側が bridge.ts だけ import すれば済むようにする
export {
  CreateStartUpPageContainer,
  RebuildPageContainer,
  ImageContainerProperty,
  TextContainerProperty,
  ImageRawDataUpdate,
  ImageRawDataUpdateResult,
  StartUpPageCreateResult,
};

/** G2 ディスプレイの物理解像度 (px) */
export const G2_WIDTH = 576;
export const G2_HEIGHT = 288;

/**
 * アプリが使う Bridge の最小インターフェース。
 * 実機・モック両方がこれを満たす。
 */
export interface Bridge {
  createStartUpPageContainer(container: CreateStartUpPageContainer): Promise<StartUpPageCreateResult>;
  rebuildPageContainer(container: RebuildPageContainer): Promise<boolean>;
  updateImageRawData(data: ImageRawDataUpdate): Promise<ImageRawDataUpdateResult>;
}

/**
 * Mac ブラウザ開発用モックブリッジ。
 * 全メソッドはコンソールにログを出して成功を返す。
 */
class MockBridge implements Bridge {
  async createStartUpPageContainer(container: CreateStartUpPageContainer): Promise<StartUpPageCreateResult> {
    console.log('[MockBridge] createStartUpPageContainer', container);
    return StartUpPageCreateResult.success;
  }

  async rebuildPageContainer(container: RebuildPageContainer): Promise<boolean> {
    console.log('[MockBridge] rebuildPageContainer', container);
    return true;
  }

  async updateImageRawData(data: ImageRawDataUpdate): Promise<ImageRawDataUpdateResult> {
    // imageData のサイズだけログ（内容は大きすぎてログ不向き）
    const len = Array.isArray(data.imageData)
      ? data.imageData.length
      : data.imageData instanceof Uint8Array
        ? data.imageData.length
        : '(unknown)';
    console.log(`[MockBridge] updateImageRawData containerID=${data.containerID} bytes=${len}`);
    return ImageRawDataUpdateResult.success;
  }
}

/**
 * 実 SDK ブリッジを Bridge インターフェースに合わせてラップする。
 * EvenAppBridge のメソッドをそのまま移譲するだけ。
 */
function wrapRealBridge(real: EvenAppBridge): Bridge {
  return {
    createStartUpPageContainer: (c) => real.createStartUpPageContainer(c),
    rebuildPageContainer: (c) => real.rebuildPageContainer(c),
    updateImageRawData: (d) => real.updateImageRawData(d),
  };
}

/**
 * ブリッジを初期化して返す。
 *
 * iPad WebView 内なら実ブリッジ、それ以外はモックブリッジになる。
 * isMock が true のときは UI で「モック動作中」と表示すること。
 */
export async function initBridge(): Promise<{ bridge: Bridge; isMock: boolean }> {
  try {
    const real = await waitForEvenAppBridge();
    return { bridge: wrapRealBridge(real), isMock: false };
  } catch (e) {
    console.warn('[bridge] SDK init failed, using MockBridge:', e);
    return { bridge: new MockBridge(), isMock: true };
  }
}
