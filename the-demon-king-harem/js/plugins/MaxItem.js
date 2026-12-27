//=============================================================================
// MaxItem.js
//=============================================================================
/*:
 * @target MZ
 * @plugindesc 物品最大所持数を設定
 * @author ポテトードラゴン
 * @url https://github.com/pota-gon/RPGMakerMZ
 * 
 * @help 物品・武器・防具の最大所持数を個別に設定できます。
 * メモ欄に <MaxItems:数値> を記入してください。
 * 
 * 例：<MaxItems:10>
 * 
 * 利用規約：
 * 作者に無断で改変、再配布が可能です。
 * 商用利用も許可します。
 */

(() => {
    'use strict';

    const _Game_Party_maxItems = Game_Party.prototype.maxItems;
    Game_Party.prototype.maxItems = function(item) {
        if (item && item.meta.MaxItems) {
            return Number(item.meta.MaxItems);
        }
        return _Game_Party_maxItems.call(this, item);
    };
})();