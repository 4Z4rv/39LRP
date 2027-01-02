/*:
 * @target MZ
 * @plugindesc プレイヤーの歩行速度を倍率で調整する（既定1.5倍）。イベント・NPCには影響しない。
 * @author ClaudeCode
 *
 * @param speedMultiplier
 * @text 速度倍率
 * @desc プレイヤーの移動距離/フレームに掛ける倍率。1.0で標準、1.5で1.5倍速。
 * @type number
 * @decimals 2
 * @min 0.10
 * @max 8.00
 * @default 1.50
 *
 * @help PlayerMoveSpeedX.js
 * プレイヤーキャラの移動速度だけを倍率で変更します（ダッシュ時もこの倍率が掛かります）。
 * イベント／フォロワーの速度は変えません。パラメータで倍率を調整してください。
 */
(() => {
  "use strict";
  const params = PluginManager.parameters("PlayerMoveSpeedX");
  const mult = Number(params.speedMultiplier || 1.5);

  const _distancePerFrame = Game_Player.prototype.distancePerFrame;
  Game_Player.prototype.distancePerFrame = function () {
    return _distancePerFrame.call(this) * mult;
  };

  // Forced routes may lower _moveSpeed. A map transfer ends that staging,
  // so normalize the player for regular field movement (also repairs saves).
  const _performTransfer = Game_Player.prototype.performTransfer;
  Game_Player.prototype.performTransfer = function () {
    const wasTransferring = this.isTransferring();
    _performTransfer.call(this);
    if (wasTransferring) this.setMoveSpeed(4);
  };
})();
