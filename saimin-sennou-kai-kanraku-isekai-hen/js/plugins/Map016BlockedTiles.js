/*:
 * @target MZ
 * @plugindesc Blocks the Map016 cells selected in the collision review UI.
 * @author Codex
 * @help
 * Map-specific collision override. Other maps and tileset flags are unchanged.
 */
(() => {
    "use strict";

    const blocked = new Set([
        "2,0", "3,0", "4,0", "5,0", "6,0",
        "2,1", "3,1", "4,1", "5,1", "6,1", "12,1", "13,1",
        "2,2", "3,2", "11,2", "12,2", "13,2",
        "12,3", "13,3",
        "3,4", "5,4", "11,4", "12,4", "13,4", "25,4", "26,4", "27,4",
        "3,5", "11,5", "12,5", "13,5", "25,5", "26,5", "27,5",
        "39,12", "40,12", "41,12",
        "39,13", "40,13", "41,13",
        "39,14", "40,14", "41,14",
        "6,15", "40,15", "41,15",
        "21,16", "32,16"
    ]);

    const originalIsPassable = Game_Map.prototype.isPassable;
    Game_Map.prototype.isPassable = function(x, y, direction) {
        if (this.mapId() === 16 && blocked.has(`${x},${y}`)) {
            return false;
        }
        return originalIsPassable.call(this, x, y, direction);
    };
})();
