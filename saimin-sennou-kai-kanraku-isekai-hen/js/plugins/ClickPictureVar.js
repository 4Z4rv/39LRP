/*:
 * @target MZ
 * @plugindesc ピクチャをクリックした瞬間に指定変数へ値を代入する（即時）。イベント実行中のループ待機による画像選択に使える。
 * @author ClaudeCode
 *
 * @command set
 * @text クリック変数の設定
 * @desc 指定ピクチャをクリックしたとき、変数に値を即代入するようにする。
 *
 * @arg pictureId
 * @type number
 * @min 1
 * @max 100
 * @default 1
 * @text ピクチャ番号
 *
 * @arg variableId
 * @type variable
 * @default 1
 * @text 代入する変数
 *
 * @arg value
 * @type number
 * @default 1
 * @text 代入する値
 *
 * @param hoverScale
 * @type number
 * @decimals 2
 * @default 1.12
 * @text ホバー拡大率
 * @desc マウスカーソルを合わせたとき、そのピクチャを何倍に拡大するか（ポップアップ演出）。
 *
 * @help ClickPictureVar.js
 * ButtonPicture が reserveCommonEvent（予約実行）でイベント中のループに反応できないのに対し、
 * 本プラグインはクリック時に $gameVariables.setValue を即実行する。
 * 使い方：ピクチャ表示 → プラグインコマンド「クリック変数の設定」→ イベント側で該当変数を
 * ループ監視し、0以外になったら分岐する。ピクチャ消去で判定も消える。
 * クリック変数を設定したピクチャは、マウスカーソルを合わせると拡大＋明るくなる（ポップアップ）。
 *
 * ★キーボード操作にも対応：十字キー（上下左右）で選択を切り替え、
 * 決定ボタン（スペース／Enter／Z）で決定できる。表示直後は先頭（ピクチャ番号が
 * 最小のもの）が選択状態。マウスホバーすると選択もそのピクチャに追従する。
 * 誤爆防止のため、UI表示から数フレームは決定キーを受け付けない。
 */
(() => {
  "use strict";
  const PLUGIN = "ClickPictureVar";
  const HOVER = Number(PluginManager.parameters(PLUGIN).hoverScale || 1.12);

  // キーボード選択の共有状態
  const CPV = { index: -1, armed: 0 };

  // 現在アクティブな（クリック変数が設定された）ピクチャ一覧（ピクチャ番号順）
  function cpvList() {
    const list = [];
    const pics = $gameScreen._pictures;
    for (let i = 0; i < pics.length; i++) {
      const p = pics[i];
      if (p && p._cpvVar) list.push(p);
    }
    return list;
  }

  function cpvConfirm(p) {
    SoundManager.playOk();               // 決定音
    $gameVariables.setValue(p._cpvVar, p._cpvVal);
  }

  PluginManager.registerCommand(PLUGIN, "set", args => {
    const pic = $gameScreen.picture(Number(args.pictureId));
    if (pic) {
      pic._cpvVar = Number(args.variableId);
      pic._cpvVal = Number(args.value);
    }
  });

  // ── キーボード操作（十字キー選択＋決定ボタン） ──
  const _gsUpdate = Game_Screen.prototype.update;
  Game_Screen.prototype.update = function () {
    _gsUpdate.call(this);
    this.updateCpvKeyboard();
  };

  Game_Screen.prototype.updateCpvKeyboard = function () {
    const list = cpvList();
    if (!list.length || $gameMessage.isBusy()) {
      CPV.index = -1;
      CPV.armed = 0;
      return;
    }
    if (CPV.index < 0 || CPV.index >= list.length) CPV.index = 0;
    // メッセージ閉じ直後の決定キー誤爆を防ぐウォームアップ
    if (CPV.armed < 8) {
      CPV.armed++;
      return;
    }
    if (Input.isRepeated("down") || Input.isRepeated("right")) {
      CPV.index = (CPV.index + 1) % list.length;
      SoundManager.playCursor();
    } else if (Input.isRepeated("up") || Input.isRepeated("left")) {
      CPV.index = (CPV.index - 1 + list.length) % list.length;
      SoundManager.playCursor();
    }
    if (Input.isTriggered("ok")) {
      cpvConfirm(list[CPV.index]);
    }
  };

  const _isClickEnabled = Sprite_Picture.prototype.isClickEnabled;
  Sprite_Picture.prototype.isClickEnabled = function () {
    const base = _isClickEnabled ? _isClickEnabled.call(this) : false;
    const p = this.picture();
    return base || !!(p && p._cpvVar && !$gameMessage.isBusy());
  };

  const _onClick = Sprite_Picture.prototype.onClick;
  Sprite_Picture.prototype.onClick = function () {
    const p = this.picture();
    if (p && p._cpvVar) {
      cpvConfirm(p);
      return;
    }
    if (_onClick) _onClick.call(this);
  };

  // ホバー/キーボード選択でポップアップ（拡大＋明るく＋選択枠＋カーソル音＋非選択を暗く）
  const _update = Sprite_Picture.prototype.update;
  Sprite_Picture.prototype.update = function () {
    _update.call(this);
    this.updateCpvHover();
  };

  Sprite_Picture.prototype.updateCpvHover = function () {
    const p = this.picture();
    if (!(p && p._cpvVar)) {
      if (this._cpvFrame) this._cpvFrame.visible = false;
      return;
    }
    if (!this._cpvFrame) {
      this._cpvFrame = new PIXI.Graphics();
      this.addChild(this._cpvFrame);
    }
    const hovered = this.visible && this.isBeingTouched() && !$gameMessage.isBusy();
    // マウスホバーでキーボード選択も追従させる
    const list = cpvList();
    if (hovered) {
      const i = list.indexOf(p);
      if (i >= 0) CPV.index = i;
    }
    // 選択状態＝マウスホバー中 or キーボードで選択中
    const selected = hovered || (CPV.index >= 0 && list[CPV.index] === p);
    p._cpvSelected = selected;
    p._cpvHovered = hovered;
    // カーソル移動音（マウスが乗った瞬間だけ。キー操作分はキー側で鳴らす）
    if (hovered && !this._cpvWasHover) SoundManager.playCursor();
    this._cpvWasHover = hovered;
    // 他のクリックピクチャが選択中か（＝自分は非選択で暗く）
    let anySelected = false;
    for (const pic of $gameScreen._pictures) {
      if (pic && pic._cpvVar && pic._cpvSelected) { anySelected = true; break; }
    }
    // 拡大（左上originでも中央から膨らむよう位置補正）
    if (this._cpvHover === undefined) this._cpvHover = 1;
    const target = selected ? HOVER : 1.0;
    this._cpvHover += (target - this._cpvHover) * 0.25;
    const baseW = this.width * this.scale.x;
    const baseH = this.height * this.scale.y;
    const grow = this._cpvHover - 1;
    this.scale.x *= this._cpvHover;
    this.scale.y *= this._cpvHover;
    this.x -= baseW * grow / 2;
    this.y -= baseH * grow / 2;
    // 明暗：選択中は明るく／他が選択中は暗く／どちらも未選択は通常
    const v = selected ? 45 : (anySelected ? -50 : 0);
    this.setColorTone([v, v, v, 0]);
    // 選択枠（選択中のみ・ゴールド）
    const w = this.width, h = this.height;
    this._cpvFrame.clear();
    if (selected) {
      this._cpvFrame.lineStyle(8, 0xffd34d, 1);
      this._cpvFrame.drawRect(3, 3, w - 6, h - 6);
    }
    this._cpvFrame.visible = selected;
    // カーソル形状（マウスホバー基準。キーボード選択ではpointerにしない）
    let anyHover = false;
    for (const pic of $gameScreen._pictures) {
      if (pic && pic._cpvVar && pic._cpvHovered) { anyHover = true; break; }
    }
    if (hovered) document.body.style.cursor = "pointer";
    else if (!anyHover) document.body.style.cursor = "auto";
  };
})();
