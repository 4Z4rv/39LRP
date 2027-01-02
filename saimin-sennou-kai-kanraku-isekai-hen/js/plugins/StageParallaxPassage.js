/*:
 * @target MZ
 * @plugindesc Limits walking to the visible floor of the 3P parallax stage.
 * @author Codex
 */
(() => {
    "use strict";
    const originalIsPassable = Game_Map.prototype.isPassable;
    Game_Map.prototype.isPassable = function(x, y, direction) {
        if (this.mapId() >= 19 && this.mapId() <= 23) {
            return x >= 3 && x <= 13 && y >= 3 && y <= 9;
        }
        return originalIsPassable.call(this, x, y, direction);
    };
})();
