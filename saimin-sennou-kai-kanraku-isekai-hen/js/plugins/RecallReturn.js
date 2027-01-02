//=============================================================================
// RecallReturn.js  (催眠洗脳・改 桐生館編・回想部屋用)
//=============================================================================
/*:
 * @target MZ
 * @plugindesc 回想中は拠点・ED部屋への転移とタイトル戻りを回想部屋へ差し替える
 * @author YOFU (Claude Code)
 *
 * @param recallMapId
 * @default 7
 * @param x
 * @default 8
 * @param y
 * @default 8
 * @param switchId
 * @text 回想中スイッチ
 * @desc 回想部屋に入ると自動でON（タイトルの回想モードは別セッションなので戻す必要なし）
 * @default 290
 * @param redirectMaps
 * @text 差し替える転移先マップ
 * @desc クロス/3Pイベントの「戻り先」（拠点・ED部屋）。カンマ区切り
 * @default 18,24
 * @param skipCommonEvents
 * @text 回想中は呼ばないCE
 * @desc 解放判定など、回想で走ると困るコモンイベント。カンマ区切り
 * @default 2299
 *
 * @help
 * クロス／3Pイベントは終わると拠点(18)やED部屋(24)へ転移し、E1はタイトルへ戻る。
 * 回想部屋から再生したときだけ、それらを回想部屋への転移に置き換える。
 * 事後の解放判定（CE2299＝解放カード）は回想中は呼ばない。
 * 途中のロケ地マップ（湯殿・客室など）への転移はそのまま通す。
 */
(() => {
    const P = PluginManager.parameters("RecallReturn");
    const MAP = Number(P.recallMapId || 7), X = Number(P.x || 8), Y = Number(P.y || 8);
    const SW = Number(P.switchId || 290);
    const REDIRECT = String(P.redirectMaps || "18,24").split(",").map(Number);
    const SKIP = String(P.skipCommonEvents || "2299").split(",").map(Number);
    const active = () => $gameSwitches && $gameSwitches.value(SW);

    const _onMapLoaded = Scene_Map.prototype.onMapLoaded;
    Scene_Map.prototype.onMapLoaded = function() {
        _onMapLoaded.call(this);
        if ($gameMap.mapId() === MAP && !$gameSwitches.value(SW)) $gameSwitches.setValue(SW, true);
    };

    const _c201 = Game_Interpreter.prototype.command201;
    Game_Interpreter.prototype.command201 = function(params) {
        if (active() && params[0] === 0 && REDIRECT.includes(params[1])) {
            params = [0, MAP, X, Y, 8, params[5]];
        }
        return _c201.call(this, params);
    };

    const _c117 = Game_Interpreter.prototype.command117;
    Game_Interpreter.prototype.command117 = function(params) {
        if (active() && SKIP.includes(params[0])) return true;
        return _c117.call(this, params);
    };

    const _c354 = Game_Interpreter.prototype.command354;
    Game_Interpreter.prototype.command354 = function() {
        if (active()) {
            if ($gameParty.inBattle()) return true;
            $gamePlayer.reserveTransfer(MAP, X, Y, 8, 0);
            this.setWaitMode("transfer");
            return true;
        }
        return _c354.call(this);
    };
})();
