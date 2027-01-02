/*:
 * @target MZ
 * @plugindesc 確認用：URL に ?scene=場面名 を付けて開くと、ニューゲームを押した直後にその場面（コモンイベント名）から始まる。付けなければ何もしない。
 * @author ClaudeCode
 * @help 例） http://127.0.0.1:8130/index.html?scene=ガルナ10-4
 * ?debug を付けて開くと、ニューゲームでオープニングを飛ばして物置部屋から操作できる（スイッチ41＝OP視聴済みをON）。
 * 製品版（exe）では URL に何も付かないので動作しない。
 */
(() => {
  "use strict";
  const q = typeof location !== "undefined" ? location.search : "";
  if (/[?&]debug/.test(q)) {   // 2026-10-20：デバッグ中はOPなしで最初から操作（ニューゲーム直後＝マップのイベントが動く前にスイッチ41をON）
    const _cmdNew = Scene_Title.prototype.commandNewGame;
    Scene_Title.prototype.commandNewGame = function () { _cmdNew.apply(this, arguments); $gameSwitches.setValue(41, true); };
    // デバッグの水晶を出す（スイッチ292）。ロードしたセーブでも出るように、マップを開くたびに ON
    const _mapStart = Scene_Map.prototype.start;
    Scene_Map.prototype.start = function () { _mapStart.apply(this, arguments); if (!$gameSwitches.value(292)) { $gameSwitches.setValue(292, true); $gameMap.requestRefresh(); } };
  }
  // ?battle=敵グループ名&st=ステージ → ニューゲームですぐその戦闘（戦闘のエロ要素の確認用・2026-10-20）
  const bm = q.match(/[?&]battle=([^&]+)/), sm = q.match(/[?&]st=(\d+)/);
  if (bm) {
    const _cmdNew2 = Scene_Title.prototype.commandNewGame;
    Scene_Title.prototype.commandNewGame = function () { _cmdNew2.apply(this, arguments); $gameSwitches.setValue(41, true); window._dbgBattle = true; };
    const _mapStart2 = Scene_Map.prototype.start;
    Scene_Map.prototype.start = function () {
      _mapStart2.apply(this, arguments);
      if (!window._dbgBattle) return;
      const name = decodeURIComponent(bm[1]), tid = $dataTroops.findIndex(x => x && x.name === name);
      window._dbgBattle = false;
      if (tid > 0) { if (sm) $gameVariables.setValue(62, Number(sm[1])); BattleManager.setup(tid, true, true); SceneManager.push(Scene_Battle); }
      else window._dbgBattle = false;
    };
  }
  const m = q.match(/[?&]scene=([^&]+)/);
  if (!m) return;
  const name = decodeURIComponent(m[1]);
  let pending = false;
  const _setup = DataManager.setupNewGame;
  DataManager.setupNewGame = function () { _setup.apply(this, arguments); pending = true; };
  const _start = Scene_Map.prototype.start;
  Scene_Map.prototype.start = function () {
    _start.apply(this, arguments);
    if (!pending) return;
    pending = false;
    const ce = $dataCommonEvents.find(e => e && e.name === name);
    if (ce) $gameTemp.reserveCommonEvent(ce.id);
  };
})();
