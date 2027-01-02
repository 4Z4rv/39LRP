//=============================================================================
// GlobalRecallFlags.js  (催眠洗脳 病院編・回想室用)
//=============================================================================
/*:
 * @target MZ
 * @plugindesc 回想解放スイッチをセーブと別のグローバル記録に保存し、回想部屋で読み戻す
 * @author YOFU (Claude Code)
 *
 * @param ranges
 * @text 対象スイッチ範囲
 * @desc 「開始-終了」をカンマ区切り。例: 21-35,41-155
 * @default 21-35,41-155
 *
 * @param recallMapId
 * @text 回想部屋マップID
 * @desc このマップに入ったとき、グローバル記録をスイッチへ読み戻す（0=全マップで読み戻す）
 * @default 7
 *
 * @help
 * ・対象範囲のスイッチがONになると、即座にグローバル記録（save/recall.rmmzsave）へ保存します。
 * ・回想部屋（recallMapId）に入ったとき、グローバル記録でONのものをスイッチにONとして反映します。
 *   → タイトルの「回想モード」（AnotherNewGame・ニューゲーム状態）から直接入っても、
 *     これまで見たシーンが全部開いた状態になります。
 * ・OFFへの変更はグローバル記録に反映しません（一度開いた回想は閉じない）。
 */
(() => {
    const PN = "GlobalRecallFlags";
    const P = PluginManager.parameters(PN);
    const ranges = String(P.ranges || "21-35,41-155").split(",").map(s => s.trim().split("-").map(Number)).filter(a => a.length === 2);
    const recallMapId = Number(P.recallMapId || 7);
    const inRange = id => ranges.some(([a, b]) => id >= a && id <= b);
    const KEY = "recall";
    let _cache = null;      // {ids:[...]}
    let _saving = false;
    let _dirty = false;

    const load = () => {
        if (_cache) return Promise.resolve(_cache);
        return StorageManager.loadObject(KEY).then(o => { _cache = (o && Array.isArray(o.ids)) ? o : { ids: [] }; return _cache; })
            .catch(() => { _cache = { ids: [] }; return _cache; });
    };
    const save = () => {
        if (_saving) { _dirty = true; return; }
        _saving = true;
        StorageManager.saveObject(KEY, _cache).catch(() => {}).finally(() => { _saving = false; if (_dirty) { _dirty = false; save(); } });
    };
    // 起動時に読み込んでおく
    const _Scene_Boot_start = Scene_Boot.prototype.start;
    Scene_Boot.prototype.start = function() { load(); _Scene_Boot_start.call(this); };

    const _setValue = Game_Switches.prototype.setValue;
    Game_Switches.prototype.setValue = function(switchId, value) {
        _setValue.call(this, switchId, value);
        if (value && inRange(switchId)) {
            load().then(c => { if (!c.ids.includes(switchId)) { c.ids.push(switchId); save(); } });
        }
    };
    // 回想部屋に入ったら読み戻す
    const _Scene_Map_onMapLoaded = Scene_Map.prototype.onMapLoaded;
    Scene_Map.prototype.onMapLoaded = function() {
        _Scene_Map_onMapLoaded.call(this);
        if (recallMapId === 0 || $gameMap.mapId() === recallMapId) {
            const c = _cache || { ids: [] };
            for (const id of c.ids) { if (!$gameSwitches.value(id)) _setValue.call($gameSwitches, id, true); }
        }
    };
})();
