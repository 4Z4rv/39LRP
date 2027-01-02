/*:
 * @target MZ
 * @plugindesc 簡易戦闘：ダンジョンで決定キー(スペース)を押すと「催眠の光」を撃ち、当たった女モンスターをその場で倒す
 * @help MonsterShot.js（催眠洗脳改・異世界編 2026-10-04。参考作 1001 の簡易戦闘を1本のプラグインに再実装）
 *
 * ■使い方
 *  - マップのメモに <ShotMap> を書く（このマップでだけ決定キー＝発射になる）
 *  - 名前「催眠の光」のイベントを1つ置く（画像なし・すり抜け。弾として動かす）
 *  - 女モンスターのイベントのメモに <Monster:コモンイベント番号> を書く
 *    → 光が当たるとそのイベントを消し、変数50にイベントIDを入れて、指定のコモンイベントを予約する
 *  - 体当たり（接触）は従来どおりイベント側の処理（通常戦闘）
 *  - 倒した女モンスターは、イベント（Hシーン等）が終わってから RESPAWN フレーム後に元の位置へ戻る（2026-10-20：マップを出入りしないと復活しなかった）
 * ■注意：本体ファイルは tools/MonsterShot.js。build_proto.py が game/js/plugins/ へ写して登録する（直接編集しない）
 */
(() => {
    "use strict";
    const RANGE = 5;                 // 射程（マス）
    const HIT = 0.7;                 // 当たり判定の距離
    const RESPAWN = 180;             // 復活までのフレーム数（60＝1秒。イベント実行中は数えない）
    const SHOT_IMAGE = ["!Flame", 6];
    const SHOT_SE = { name: "Shot3", volume: 40, pitch: 110, pan: 0 };
    const isShotMap = () => !!($dataMap && /<ShotMap>/.test($dataMap.note || ""));
    const shotEvent = () => $gameMap.events().find(e => e.event().name === "催眠の光");

    const _triggerButtonAction = Game_Player.prototype.triggerButtonAction;
    Game_Player.prototype.triggerButtonAction = function() {
        if (isShotMap() && Input.isTriggered("ok") && !$gameMap.isEventRunning()) {
            fireShot();
            return true;
        }
        return _triggerButtonAction.call(this);
    };

    function fireShot() {
        const s = shotEvent();
        if (!s || s._shotActive) return;
        s._shotActive = true;
        s.locate($gamePlayer.x, $gamePlayer.y);
        s.setDirection($gamePlayer.direction());
        s.setImage(SHOT_IMAGE[0], SHOT_IMAGE[1]);
        s.setThrough(true);
        s.setMoveSpeed(6);
        s.setTransparent(false);
        AudioManager.playSe(SHOT_SE);
        const list = [];
        for (let i = 0; i < RANGE; i++) list.push({ code: Game_Character.ROUTE_MOVE_FORWARD });
        list.push({ code: Game_Character.ROUTE_END });
        s.forceMoveRoute({ list, repeat: false, skippable: true, wait: false });
    }

    function endShot(s) {
        s._shotActive = false;
        s.setImage("", 0);
        s.setTransparent(true);
    }

    function hit(s, e, ceId) {
        endShot(s);
        $gameVariables.setValue(50, e.eventId());
        e.erase();
        $gameTemp.reserveCommonEvent(ceId);
    }

    function respawn(map) {
        if (map.isEventRunning() || $gameMessage.isBusy()) return;
        for (const e of map.events()) {
            if (!e._erased || !/<Monster:\d+>/.test(e.event().note || "")) continue;
            e._respawnWait = (e._respawnWait || 0) + 1;
            if (e._respawnWait < RESPAWN) continue;
            const ox = e.event().x, oy = e.event().y;
            if (Math.abs($gamePlayer.x - ox) + Math.abs($gamePlayer.y - oy) <= 1) continue;   // 主人公が真上・隣にいる時は待つ
            e._respawnWait = 0; e._erased = false; e.locate(ox, oy); e.refresh();
        }
    }

    const _update = Game_Map.prototype.update;
    Game_Map.prototype.update = function(sceneActive) {
        _update.call(this, sceneActive);
        if (!isShotMap()) return;
        respawn(this);
        const s = shotEvent();
        if (!s || !s._shotActive) return;
        for (const e of this.events()) {
            if (e === s || e._erased) continue;
            const m = (e.event().note || "").match(/<Monster:(\d+)>/);
            if (!m) continue;
            if (Math.hypot(e._realX - s._realX, e._realY - s._realY) < HIT) {
                hit(s, e, Number(m[1]));
                return;
            }
        }
        if (!s.isMoving() && !s.isMoveRouteForcing()) endShot(s);
    };
})();
