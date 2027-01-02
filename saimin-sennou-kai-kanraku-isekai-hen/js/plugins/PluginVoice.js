/*:
 * @target MZ
 * @plugindesc ボイス単一チャンネル化＋喘ぎBGSダッキング：voice/ 音声再生中は喘ぎBGSを止め、終わったら再開する。
 * @author ClaudeCode
 *
 * @param volume
 * @text 音量(0-100)
 * @type number
 * @min 0 @max 100
 * @default 100
 *
 * @help
 * ボイスは通常の「SEの演奏」コマンドで audio/se/voice/<name>.ogg を鳴らす
 * （ファイル名を voice/<name> と指定）。本プラグインは：
 *  1. 新しいボイスで前のボイスを自動停止（単一チャンネル）
 *  2. ボイス再生中は喘ぎ声BGS（bgs/piston 以外のBGS）をミュートし、
 *     ボイスが終わるとフェードインで再開（ピストン音は鳴りっぱなし）
 *  3. 場所移動・メニュー等の画面遷移でボイス停止＋BGS復帰
 * 旧API（スクリプト PluginVoice.play('name')）も引き続き使用可能。
 */
var PluginVoice = (function () {
  "use strict";
  var params = PluginManager.parameters("PluginVoice");
  var VOL = Number(params.volume || 100);
  var PISTON = "bgs/piston";
  var ducking = false;
  var holdCount = 0;

  function isVoiceName(name) {
    return name && String(name).indexOf("voice/") === 0;
  }

  function stop() {
    try {
      var list = AudioManager._seBuffers || [];
      for (var i = 0; i < list.length; i++) {
        var b = list[i];
        if (b && isVoiceName(b.name)) b.stop();
      }
    } catch (e) {}
    holdCount = 0;
  }

  function anyVoicePlaying() {
    try {
      var list = AudioManager._seBuffers || [];
      for (var i = 0; i < list.length; i++) {
        var b = list[i];
        if (b && isVoiceName(b.name) && b.isPlaying()) return true;
      }
    } catch (e) {}
    return false;
  }

  // 喘ぎBGS（piston以外の全BGSライン）をミュート
  function duckBgs() {
    try {
      if (AudioManager.iterateAllBgs) {
        AudioManager.iterateAllBgs(function (buffer) {
          var cur = AudioManager._currentBgs;
          if (buffer && cur && String(cur.name).indexOf(PISTON) !== 0) buffer.volume = 0;
        });
      } else if (AudioManager._bgsBuffer && AudioManager._currentBgs) {
        if (String(AudioManager._currentBgs.name).indexOf(PISTON) !== 0) AudioManager._bgsBuffer.volume = 0;
      }
    } catch (e) {}
    ducking = true;
  }

  // ミュートしたBGSを正規音量に戻してフェードイン
  function restoreBgs() {
    try {
      if (AudioManager.iterateAllBgs) {
        AudioManager.iterateAllBgs(function (buffer) {
          var cur = AudioManager._currentBgs;
          if (buffer && cur && String(cur.name).indexOf(PISTON) !== 0) {
            AudioManager.updateBgsParameters(cur);
            buffer.fadeIn(0.4);
          }
        });
      } else if (AudioManager._bgsBuffer && AudioManager._currentBgs) {
        AudioManager.updateBgsParameters(AudioManager._currentBgs);
        AudioManager._bgsBuffer.fadeIn(0.4);
      }
    } catch (e) {}
    ducking = false;
  }

  // SE再生をフック：voice/ 系の新規再生時に前のボイスを止め、喘ぎBGSをミュート
  var _AM_playSe = AudioManager.playSe;
  AudioManager.playSe = function (se) {
    if (se && isVoiceName(se.name)) {
      stop();
      duckBgs();
      holdCount = 120; // 読み込み待ち中も復帰しない猶予(2秒)
    }
    _AM_playSe.call(this, se);
  };

  // ★2026-10-22：ボイス再生中に喘ぎBGSが切り替わると、新しい喘ぎがフル音量で鳴っていた（絵の切替で喘ぎを変えるようにしたため）
  //   → ダッキング中に始まった喘ぎBGS（ピストン以外）も即ミュート
  var _AM_playBgs = AudioManager.playBgs;
  AudioManager.playBgs = function (bgs, pos) {
    _AM_playBgs.apply(this, arguments);
    try {
      if (ducking && bgs && bgs.name && String(bgs.name).indexOf(PISTON) !== 0 && this._bgsBuffer) this._bgsBuffer.volume = 0;
    } catch (e) {}
  };

  // 毎フレーム監視：ボイスが終わったらBGS復帰
  var _SM_updateScene = SceneManager.updateScene;
  SceneManager.updateScene = function () {
    _SM_updateScene.apply(this, arguments);
    if (ducking) {
      if (anyVoicePlaying()) {
        holdCount = 10;
      } else if (holdCount > 0) {
        holdCount--;
      } else {
        restoreBgs();
      }
    }
  };

  // ★9/27：1行のセリフが長くて2ウィンドウに分かれると、送った瞬間に声が切れて続きが無音になっていた。
  //   → ボイスはウィンドウを閉じた時ではなく「次の文章の表示」で判定して止める：
  //     ・その文章の直前に新しいボイスがある → 何もしない（playSe側で前の声を止める）
  //     ・同じ話者の続きのウィンドウ（心の声を含む）→ 止めずに鳴らし続ける
  //     ・それ以外（地の文・別の話者）→ 止める（喘ぎBGSが復帰）
  var voiceSpeaker = null;
  var _GI_command250 = Game_Interpreter.prototype.command250;
  Game_Interpreter.prototype.command250 = function (params) {
    if (params[0] && isVoiceName(params[0].name)) {
      var nx = this._list && this._list[this._index + 1];
      voiceSpeaker = nx && nx.code === 101 ? nx.parameters[4] || "" : null;
    }
    return _GI_command250.call(this, params);
  };
  var _GI_command101 = Game_Interpreter.prototype.command101;
  Game_Interpreter.prototype.command101 = function (params) {
    var pv = this._list && this._list[this._index - 1];
    var hasNewVoice = pv && pv.code === 250 && pv.parameters[0] && isVoiceName(pv.parameters[0].name);
    if (!hasNewVoice) {
      var nx = this._list && this._list[this._index + 1];
      var text = nx && nx.code === 401 ? String(nx.parameters[0]) : "";
      var sp = params[4] || "";
      var cont = voiceSpeaker && sp === voiceSpeaker;   // 9/27②：同じ話者が続く間（心の声を含む）は止めない
      if (!cont) { stop(); voiceSpeaker = null; }
    }
    return _GI_command101.call(this, params);
  };

  function play(name) {
    if (!name) { stop(); return; }
    AudioManager.playSe({ name: "voice/" + name, volume: VOL, pitch: 100, pan: 0 });
  }

  // 画面が切り替わる/戦闘・メニューへ入るときは声を止めてBGSを戻す
  var _SM_goto = SceneManager.goto;
  SceneManager.goto = function (sceneClass) {
    stop();
    if (ducking) restoreBgs();
    _SM_goto.call(this, sceneClass);
  };

  return { play: play, stop: stop };
})();
