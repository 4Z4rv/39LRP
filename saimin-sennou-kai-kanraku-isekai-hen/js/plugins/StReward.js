//=============================================================================
// StReward.js  ステージ戦闘の報酬（円）を変数で指定する（YOFU 催眠洗脳改・2026-09-24）
//   変数30 > 0 のとき、その戦闘の獲得金額を変数30の値にする（敵データの所持金は無視）。
//   戦闘結果ウィンドウ（経験値と同じ場所）に「○円を手に入れた！」と表示され、実際に加算される。
//   ステージ選択→戦闘の直前に変数30をセットし、勝利後CEで0に戻す（build_stages.py が配線）。
//=============================================================================
/*:
 * @target MZ
 * @plugindesc ステージ戦闘の報酬（円）を変数30で指定（経験値と同じ結果表示に出す）
 * @author YOFU RPG Studio
 * @help 変数30>0 なら戦闘の獲得金額＝変数30。0 なら敵データどおり。
 */
(() => {
  const VAR_ID = 30;
  const _goldTotal = Game_Troop.prototype.goldTotal;
  Game_Troop.prototype.goldTotal = function() {
    const v = $gameVariables.value(VAR_ID);
    return v > 0 ? v : _goldTotal.call(this);
  };
})();
