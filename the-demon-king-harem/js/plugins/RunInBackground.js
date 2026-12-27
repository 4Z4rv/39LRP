/*:
 * @target MZ
 * @plugindesc 允许游戏在后台/失去焦点/最小化时保持运行和播放声音
 * @author Custom
 *
 * @help
 * 开启此插件后，当玩家切换到其他窗口或最小化游戏时，
 * 游戏的进程（包括并行事件、战斗、移动等）和声音将不会暂停。
 */

(() => {
    'use strict';

    // 1. 覆盖焦点检测，强制返回 true
    SceneManager.isGameActive = function() {
        return true;
    };

    // 2. 覆盖静音机制，防止失去焦点或隐藏时静音
    WebAudio._shouldMuteOnHide = function() {
        return false;
    };

    // 3. 核心修改：接管底层帧刷新循环（防止最小化时 requestAnimationFrame 被浏览器挂起）
    const _SceneManager_initGraphics = SceneManager.initGraphics;
    SceneManager.initGraphics = function() {
        _SceneManager_initGraphics.call(this);
        this._setupBackgroundLoop();
    };

    SceneManager._setupBackgroundLoop = function() {
        let lastTime = performance.now();
        
        // 使用精度较低但不受最小化限制的 setInterval 作为后台兜底
        setInterval(() => {
            // 当窗口在后台或最小化时（通过 document.hidden 判断）
            if (document.hidden && this._scene) {
                const currentTime = performance.now();
                // 模拟正常的帧间隔（大约每秒 60 帧，约 16.67 毫秒一帧）
                if (currentTime - lastTime >= 16.6) {
                    // 强行触发游戏主循环更新
                    this.updateMain();
                    lastTime = currentTime;
                }
            } else {
                // 如果在台前，更新时间戳，把控制权还给正常的 requestAnimationFrame
                lastTime = performance.now();
            }
        }, 4); // 以尽可能快的频率检查，确保维持在 60 帧左右
    };
})();