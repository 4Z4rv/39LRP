//=============================================================================
// MapBgsCleanup.js  (催眠洗脳・改 桐生館編)
//=============================================================================
/*:
 * @target MZ
 * @plugindesc マップを自由に歩ける状態に戻ったら、鳴り残っているBGS（喘ぎ・ピストン音）を全停止する安全装置
 * @author YOFU (Claude Code)
 * @base ParallelBgs
 * @orderAfter ParallelBgs
 *
 * @param idleFrames
 * @text 待ちフレーム
 * @desc イベントが終わってからこのフレーム数、何も動いていなければ停止（60＝約1秒）
 * @default 20
 *
 * @param fieldBgm
 * @text 拠点BGM
 * @desc マップ操作に戻ったときBGMが止まっていたら流し直す曲（CE7「拠点BGM」と同じ）。空＝何もしない
 * @default Town4
 *
 * @help
 * この作品のBGSはすべてHシーン用（マップの環境音BGSは無い）。
 * Hシーンの事後などで止め忘れがあっても、マップ操作に戻った時点で必ず止まる。
 * さらに、マップ操作に戻った時点でBGMが止まっていたら拠点BGMを流し直す（Hシーン後のフェードアウトで消えたまま、の防止）。
 * マップ自体にBGMの自動演奏設定がある場合（回想部屋など）は触らない。
 * ※マップに環境音BGSを付けるようになったら、このプラグインは外すか条件を足すこと。
 */
(() => {
    const P = PluginManager.parameters("MapBgsCleanup");
    const IDLE = Number(P.idleFrames || 20);
    const FIELD_BGM = String(P.fieldBgm == null ? "Town4" : P.fieldBgm);
    const noBgm = () => !(AudioManager._currentBgm && AudioManager._currentBgm.name)   // 演奏中の曲が無い＝フェードアウト/停止済み（再生前のバッファ判定は自動再生制限で誤爆するので使わない）;
    let idle = 0;
    const anyBgs = () => {
        const cur = AudioManager._currentAllBgs || [];
        if (cur.some(b => b && b.name)) return true;
        return !!(AudioManager._currentBgs && AudioManager._currentBgs.name);
    };
    const _update = Scene_Map.prototype.update;
    Scene_Map.prototype.update = function() {
        _update.call(this);
        const busy = $gameMap.isEventRunning() || $gameMessage.isBusy() || $gamePlayer.isTransferring() || SceneManager.isSceneChanging();
        if (busy) { idle = 0; return; }
        if (++idle >= IDLE) {
            if (anyBgs()) { if (AudioManager.stopAllBgs) AudioManager.stopAllBgs(); else AudioManager.stopBgs(); }
            if (FIELD_BGM && !($dataMap && $dataMap.autoplayBgm) && noBgm()) AudioManager.playBgm({ name: FIELD_BGM, volume: 90, pitch: 100, pan: 0 });
            idle = 0;
        }
    };
})();
