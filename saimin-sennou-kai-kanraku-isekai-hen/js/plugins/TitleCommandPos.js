/*:
 * @target MZ
 * @plugindesc タイトルの選択肢を上に横一列で置く（タイトル絵の文字・顔に重ねない）
 * @help TitleCommandPos.js（催眠洗脳改・異世界編 2026-10-14）
 * タイトル絵（FANZAサムネ）の下半分にロゴがあるので、選択肢を画面上端に横一列で並べ、半透明にする。
 * ■注意：本体ファイルは tools/TitleCommandPos.js。build_proto.py が game/js/plugins/ へ写して登録する（直接編集しない）
 */
(() => {
    "use strict";
    // AnotherNewGame が選択肢を足したあと「行数ぶんの高さ・中央寄せ」に戻すので、その後で1行・上端に置き直す
    Window_TitleCommand.prototype.maxCols = function() { return 4; };
    Window_TitleCommand.prototype.itemTextAlign = function() { return "center"; };
    const _make = Window_TitleCommand.prototype.makeCommandList;
    Window_TitleCommand.prototype.makeCommandList = function() {
        _make.call(this);
        const h = this.fittingHeight(1);
        if (this.height !== h) { this.height = h; this.createContents(); }
        this.updatePlacement();
    };
    Window_TitleCommand.prototype.updatePlacement = function() {
        this.x = 8; this.y = 4; this.width = Graphics.boxWidth - 16;
    };
    Scene_Title.prototype.commandWindowRect = function() {
        return new Rectangle(8, 4, Graphics.boxWidth - 16, this.calcWindowHeight(1, true));
    };
    const _create = Scene_Title.prototype.createCommandWindow;
    Scene_Title.prototype.createCommandWindow = function() { _create.call(this); this._commandWindow.opacity = 140; };
})();
