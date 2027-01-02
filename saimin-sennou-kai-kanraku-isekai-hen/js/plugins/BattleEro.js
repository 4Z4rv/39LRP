/*:
 * @target MZ
 * @plugindesc 戦闘のエロ要素（試作）：段階脱衣・快感ゲージと戦闘中絶頂・攻撃ごとの喘ぎボイス・お触り／拘束のカットイン
 * @help BattleEro.js（催眠洗脳改・異世界編 2026-10-20 試作。まずヴァレリアだけ）
 * 敵キャラのメモに <EroK:valeria> を書くと有効。
 *  - 段階脱衣：HP 66%以下で enemies/proto/<k>_s1、33%以下で <k>_s2 に差し替え（フラッシュ＋服が破れる音＋ひと言）
 *  - 快感ゲージ：攻撃が当たるたびに上がる（幻覚・拘束は多め）。満タンで戦闘中に絶頂→そのまま勝利
 *  - ボイス：se/voice/battle_<k>_hit1..3（ふだん）・touch1..2（お触り／拘束）・mid1..2（快感40〜）・high1..2（快感75〜）・climax
 *  - カットイン：幻覚（スキルタイプ4）・拘束（5）の技で、そのヒロインの St1/St2 の行為CGを小窓で一瞬出す
 * ■注意：本体は tools/BattleEro.js。build_proto.py が game/js/plugins/ へ写して登録する（直接編集しない）
 */
(() => {
    "use strict";
    // カットイン：スキルタイプ→系統。動画は movies/cutin/<k>_<系統>.webm（音つき）。どの系統があるか・重ねる喘ぎは build_proto.py が敵のメモに書く（<EroCut:phys,…><EroMoan:bgs/…>）
    const KIND = { 1: "phys", 2: "mind", 3: "hypno", 4: "illu", 5: "bind" };
    const noteOf = b => b.enemy().note || "";
    const cutKind = (b, st) => { const m = noteOf(b).match(/<EroCut:([\w,]+)>/); return m && m[1].split(",").includes(KIND[st]) ? KIND[st] : null; };
    const cutMoan = b => (noteOf(b).match(/<EroMoan:([^>]+)>/) || [])[1];
    const CUT_SEC = 3.2;
    const USE_GAUGE = false;   // 快感ゲージ・戦闘中の絶頂勝ち（2026-10-20 制作者「絶頂ゲージいらない」で停止。true で復活）
    const PL_MUL = { 1: 0.5, 2: 1.0, 3: 1.3, 4: 1.8, 5: 1.8 };   // スキルタイプ別の快感倍率（物理・精神・催眠・幻覚・拘束）
    const ero = b => b && b.isEnemy && b.isEnemy() && ((b.enemy().note || "").match(/<EroK:([\w]+)>/) || [])[1];
    const hasVoice = k => $gameTroop.members().some(e => ero(e) === k && /<EroV>/.test(e.enemy().note || ""));   // 戦闘ボイスがある子だけ（無い子で鳴らすと読み込みエラーで止まる）
    const voice = (k, n) => { if (hasVoice(k)) AudioManager.playSe({ name: `voice/battle_${k}_${n}`, volume: 100, pitch: 100, pan: 0 }); };
    const pick = a => a[Math.floor(Math.random() * a.length)];
    const log = t => { const w = BattleManager._logWindow; if (w) w.push("addText", t); };

    // ---- 快感とボイス ----
    const _apply = Game_Action.prototype.apply;
    Game_Action.prototype.apply = function(target) {
        _apply.call(this, target);
        const k = ero(target), r = target.result();
        if (!k || !r.isHit() || !this.isSkill()) return;
        if (!hasVoice(k)) return;   // 快感ゲージ・カットインは試作中＝ボイスのある子だけ
        const st = this.item().stypeId, touch = st === 4 || st === 5;
        // 快感＝与えたダメージの割合×系統の倍率（2026-10-20 制作者「ゲージが溜まる前にHPが無くなる」）
        // 物理だけ＝ふつうに倒れる／精神・催眠・幻覚・拘束を混ぜる＝絶頂勝ち。とどめと同時に満タンなら絶頂を優先
        if (!USE_GAUGE) {   // ゲージなし：声は残りHPで変える（減るほど感じた声）・倒した瞬間に絶頂の声
            const h = target.hpRate();
            voice(k, target.isDead() ? "climax" : touch ? pick(["touch1", "touch2"]) : h <= 0.33 ? pick(["high1", "high2"]) : h <= 0.66 ? pick(["mid1", "mid2"]) : pick(["hit1", "hit2", "hit3"]));
            if (!target.isDead()) { const kind = cutKind(target, st); if (kind && cutinChance(target, st)) playCutin(k, kind, this.item().name, cutMoan(target)); }
            return;
        }
        const share = 100 * Math.max(0, r.hpDamage) / target.mhp;
        target._pleasure = Math.min(100, (target._pleasure || 0) + Math.round(share * (PL_MUL[st] || 1) + 4 + Math.random() * 3));
        const p = target._pleasure;
        if (p >= 100) {
            if (target.isDead()) { target.removeState(target.deathStateId()); target.setHp(1); target.result().addedStates = []; }
            target._climaxPending = true; return;
        }
        voice(k, touch ? pick(["touch1", "touch2"]) : p >= 75 ? pick(["high1", "high2"]) : p >= 40 ? pick(["mid1", "mid2"]) : pick(["hit1", "hit2", "hit3"]));
        const kind = cutKind(target, st); if (kind && cutinChance(target, st)) playCutin(k, kind, this.item().name, cutMoan(target));
        if (p >= 75 && !target._said75) { target._said75 = true; log(`Cơ thể ${target.name()} nóng bừng lên……!`); }
    };

    // カットインの頻度（2026-10-20 制作者）：その戦闘で系統ごとに初回は必ず・2回目以降は3回に1回
    function cutinChance(target, st) {
        const seen = target._eroCutSeen || (target._eroCutSeen = {});
        if (!seen[st]) { seen[st] = true; return true; }
        return Math.random() < 1 / 3;
    }

    // ---- 段階脱衣・絶頂（行動の後でまとめて処理） ----
    const _endAction = BattleManager.endAction;
    BattleManager.endAction = function() { _endAction.call(this); eroCheck(); };
    function eroCheck() {
        for (const e of $gameTroop.members()) {
            const k = ero(e); if (!k || e.isDead()) continue;
            const r = e.hpRate(), stage = r <= 0.33 ? 2 : r <= 0.66 ? 1 : 0;
            if (/<EroStrip>/.test(noteOf(e)) && stage > (e._stripStage || 0)) {   // 段階脱衣はヒロインだけ（女モンスターは脱衣の絵なし）
                e._stripStage = stage; { const st = outfitSt(e); e._battlerName = st && stage === 1 ? `proto/${k}_st${st}_s1` : `proto/${k}_s${stage}`; }
                $gameScreen.startFlash([255, 255, 255, 200], 20); AudioManager.playSe({ name: "Slash1", volume: 90, pitch: 120, pan: 0 });
                voice(k, stage === 1 ? "touch1" : "high1");
                log(stage === 1 ? `Quần áo của ${e.name()} rách toạc, chỉ còn lại mỗi đồ lót!` : `${e.name()} đã bị lột sạch trần trụi!`);
            }
            if (e._climaxPending) {
                e._climaxPending = false;
                $gameScreen.startFlash([255, 220, 240, 255], 60); voice(k, "climax");
                AudioManager.playSe({ name: "Water1", volume: 80, pitch: 120, pan: 0 });
                log(`${e.name()} đã lên đỉnh ngay giữa trận chiến!`);
                const bonus = 300 + 150 * Math.floor(e.mhp / 150);   // 絶頂勝ちのごほうび（2026-10-20 制作者＝案A）
                $gameParty.gainGold(bonus); log(`Thưởng thắng bằng khoái cảm! Nhận được ${bonus}G!`);
                e.addState(e.deathStateId()); e.performCollapse();
            }
        }
    }
    window.BattleEro_check = eroCheck;   // 確認用
    // ステージの衣装（2026-10-20）：<EroSt:5,6,...> に今のステージ（変数62）があれば proto/<k>_st<N>（下着＝_st<N>_s1）。裸は共通 <k>_s2
    const outfitSt = e => { const m = (e.enemy().note || "").match(/<EroSt:([\d,]*)>/); const st = $gameVariables.value(62); return m && m[1].split(",").map(Number).includes(st) ? st : 0; };
    const _setup = Game_Enemy.prototype.setup;
    Game_Enemy.prototype.setup = function(id, x, y) { _setup.call(this, id, x, y); const k = ero(this), st = k && outfitSt(this); if (st) this._battlerName = `proto/${k}_st${st}`; };
    const _battlerName = Game_Enemy.prototype.battlerName;
    Game_Enemy.prototype.battlerName = function() { return this._battlerName || _battlerName.call(this); };

    // ---- 全画面カットイン（動画＝DOM の video をキャンバスに重ねる） ----
    // 設定画面の「戦闘カットイン」ON/OFF（2026-10-20 制作者）。既定 ON・config.rpgsave に保存
    ConfigManager.eroCutin = true;
    const _makeData = ConfigManager.makeData;
    ConfigManager.makeData = function() { const c = _makeData.call(this); c.eroCutin = this.eroCutin; return c; };
    const _applyData = ConfigManager.applyData;
    ConfigManager.applyData = function(c) { _applyData.call(this, c); this.eroCutin = c.eroCutin === undefined ? true : !!c.eroCutin; };
    const _addGeneral = Window_Options.prototype.addGeneralOptions;
    Window_Options.prototype.addGeneralOptions = function() { _addGeneral.call(this); this.addCommand("Cut-in chiến đấu", "eroCutin"); };
    const _maxCmd = Scene_Options.prototype.maxCommands;
    Scene_Options.prototype.maxCommands = function() { return _maxCmd.call(this) + 1; };
    let cut = null;
    const KIND_LABEL = { phys: "PHYSICAL", mind: "MIND", hypno: "HYPNOSIS", illu: "ILLUSION", bind: "BIND" };
    function playCutin(k, kind, skillName, moanFile) {   // 斜めの帯の中に動画＋技名（2026-10-20 制作者の参考画像に合わせた）
        if (cut || !ConfigManager.eroCutin) return;
        const c = Graphics._canvas, r = c.getBoundingClientRect(), s = r.width / Graphics.width;
        const box = document.createElement("div");
        Object.assign(box.style, { position: "absolute", left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px", zIndex: 20, overflow: "hidden", pointerEvents: "none" });
        const band = "polygon(0% 14%, 100% 4%, 100% 78%, 0% 92%)";   // 縦幅大きめの斜めの帯
        box.innerHTML = `
          <div class="ero-dim" style="position:absolute;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.55);opacity:0;transition:opacity .2s"></div>
          <div class="ero-band" style="position:absolute;top:0;left:0;right:0;bottom:0;transform:translateX(110%);transition:transform .28s cubic-bezier(.2,.9,.3,1.2)">
            <div style="position:absolute;top:0;left:0;right:0;bottom:0;clip-path:polygon(0% 11%,100% 1%,100% 81%,0% 95%);background:repeating-linear-gradient(-14deg,#5b1aa8 0 18px,#7a2ad0 18px 36px)"></div>
            <div style="position:absolute;top:0;left:0;right:0;bottom:0;clip-path:polygon(0% 12.5%,100% 2.5%,100% 79.5%,0% 93.5%);background:#ffe14d"></div>
            <video playsinline autoplay style="position:absolute;top:0;left:0;right:0;bottom:0;width:100%;height:100%;object-fit:cover;clip-path:${band}"></video>
            <div style="position:absolute;left:${4*s}%;top:${4.5}%;transform:rotate(-4deg);font:italic 900 ${26*s}px 'Arial Black',sans-serif;color:#fff;letter-spacing:2px;text-shadow:0 0 6px #000,2px 2px 0 #000">${KIND_LABEL[kind] || ""}</div>
            <div style="position:absolute;left:0;right:0;bottom:${3}%;text-align:center;transform:rotate(-4deg);font:900 ${54*s}px 'Meiryo',sans-serif;color:#fff;
                 -webkit-text-stroke:${3*s}px #2a0050;text-shadow:0 0 12px #ff4fb0,4px 4px 0 #2a0050">${skillName || ""}</div>
          </div>`;
        document.body.appendChild(box);
        const v = box.querySelector("video"); v.src = `movies/cutin/${k}_${kind}.webm`; v.volume = 0.9; v.muted = ["phys", "mind", "illu"].includes(kind);   // 2026-10-21 物理・精神・幻覚の動画には男の息・ささやき声が入っている＝音を消す（喘ぎBGS・効果音は別に鳴る）
        requestAnimationFrame(() => { box.querySelector(".ero-dim").style.opacity = "1"; box.querySelector(".ero-band").style.transform = "translateX(0)"; });
        let moan = null;
        try { if (moanFile) { moan = new WebAudio(`audio/bgs/${moanFile}.ogg`); moan.volume = 0.8; moan.play(true, 0); } } catch (e) {}
        AudioManager.playSe({ name: "Magic1", volume: 70, pitch: 140, pan: 0 });
        cut = { v: box, video: v, moan, end: performance.now() + CUT_SEC * 1000 };
    }
    function endCutin() {
        if (!cut) return; const { v, video, moan } = cut; cut = null;
        const band = v.querySelector(".ero-band"); band.style.transition = "transform .22s ease-in"; band.style.transform = "translateX(-110%)";
        v.querySelector(".ero-dim").style.opacity = "0";
        setTimeout(() => { video.pause(); v.remove(); }, 260);
        try { if (moan) moan.stop(); } catch (e) {}
    }
    const _isBusy = BattleManager.isBusy;
    BattleManager.isBusy = function() {
        if (cut) { if (performance.now() > cut.end || Input.isTriggered("ok") || TouchInput.isTriggered()) endCutin(); return true; }
        return _isBusy.call(this);
    };
    const _terminate = Scene_Battle.prototype.terminate;
    Scene_Battle.prototype.terminate = function() { endCutin(); _terminate.call(this); };

    // ---- 快感ゲージ（敵HPバーの下） ----
    const _createAll = Spriteset_Battle.prototype.createLowerLayer;
    Spriteset_Battle.prototype.createLowerLayer = function() {
        _createAll.call(this);
        this._eroGauge = new Sprite(new Bitmap(Graphics.width, 40)); this._eroGauge.y = 34; this.addChild(this._eroGauge);
        this._eroLast = -1;
    };
    const _update = Spriteset_Battle.prototype.update;
    Spriteset_Battle.prototype.update = function() {
        _update.call(this);
        if (!this._eroGauge || !USE_GAUGE) return;
        const e = $gameTroop.members().find(x => ero(x) && hasVoice(ero(x))), p = e ? (e._pleasure || 0) : -1;
        if (p !== this._eroLast) {
            this._eroLast = p; const b = this._eroGauge.bitmap; b.clear();
            if (p >= 0) {
                const x = 72, w = Graphics.width - 144;
                b.fontSize = 18; b.textColor = "#ff8fc8"; b.drawText("Khoái cảm", x - 60, 4, 56, 24, "right");
                b.fillRect(x, 10, w, 14, "#301020"); b.gradientFillRect(x, 10, Math.floor(w * p / 100), 14, "#ff5fa8", "#ffc0e0");
            }
        }
    };
})();
