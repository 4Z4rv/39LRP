/*:
 * @target MZ
 * @plugindesc 1枚絵マップの当たり判定：マップのメモ <PassGrid:行/行/...> で歩けるマス（.）と歩けないマス（#）を決める
 * @help PassGrid.js（催眠洗脳改・異世界編 2026-10-05）
 *
 * AIで生成した1枚絵（遠景）を敷いたマップ用。タイルを置かずに当たり判定だけを持たせる。
 *  - マップのメモに <PassGrid:#####/##...##/...> と1行ずつ「/」区切りで書く（左上が(0,0)）
 *    「.」＝歩ける ／ 「#」＝歩けない
 *  - メモにこのタグが無いマップは通常どおり（タイルの通行設定）
 * ■注意：本体ファイルは tools/PassGrid.js。build_proto.py が game/js/plugins/ へ写して登録する（直接編集しない）
 */
(() => {
    "use strict";
    let cacheKey = null, cacheGrid = null;
    function grid() {
        if (!$dataMap) return null;
        const key = $gameMap.mapId() + ":" + ($dataMap.note || "").length;
        if (key !== cacheKey) {
            const m = ($dataMap.note || "").match(/<PassGrid:([^>]+)>/);
            cacheGrid = m ? m[1].trim().split("/") : null;
            cacheKey = key;
        }
        return cacheGrid;
    }
    const _isPassable = Game_Map.prototype.isPassable;
    Game_Map.prototype.isPassable = function(x, y, d) {
        const g = grid();
        if (!g) return _isPassable.call(this, x, y, d);
        return !!(g[y] && g[y][x] === ".");
    };
})();
