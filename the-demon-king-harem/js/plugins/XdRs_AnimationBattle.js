//=================================================================================================
// Animation_Battle.js
//=================================================================================================
/*:
 * @target MZ
 * @plugindesc 全动画战斗
 * @author 芯☆淡茹水
 * @help
 * =========================================================================================
 * 〓 说明 〓
 * =========================================================================================
 * 1， 该全动画战斗，是将角色/敌人的所有战斗动作，编辑为 数据库 - 动画 ，然后在
 *     角色/敌人的备注里备注上相应动作的动画ID，战斗时各种动作就将以动画形式展现。
 * =========================================================================================
 * 2， 所有动作动画，包括角色和敌人，人物的面朝向都是 向左 。
 *     代码会根据角色和敌人的类型等因素，自动镜像翻转动画。
 * =========================================================================================
 * 3， 要使用该全动画战斗，先将默认战斗模式改为 SV战斗 ，然后至少给角色/敌人编辑并备注
 *     一个 待机动画 ， 备注 待机动画 是判断角色/敌人是否使用动画战斗的标志，其他动作
 *     若缺省（未备注）的将以 待机动画 来顶替。
 * =========================================================================================
 * 4， 该动画战斗除 魔法技能 外，全部是行走近身攻击，因动画无法判断其实际尺寸（宽高），
 *     使用动画战斗的角色/敌人需备注好其动作动画的大致宽和高，以判断近身定位，以及
 *     状态的显示位置。
 * =========================================================================================
 * 5， 数据库 - 动画 里原有的 音效 功能，动作动画改为动作语音功能。包含两种模式：
 *     -----------------------------------------------------------------
 *     A  保持默认的声音顺序播放。
 *     -----------------------------------------------------------------
 *     B  动画开始播放时，随机从所有设置的声音里抽取一个播放，
 *        动画在播放过程中就不再播放当前动画帧设置的声音了。
 *     -----------------------------------------------------------------
 *     该功能备注见 动作动画的备注 的第 6 条 。
 * =========================================================================================
 * 6， 数据库 - 动画 里原有的 对象闪烁颜色 功能，动作动画改为 攻击动画（包括技能动画） 的 
 *     伤害时机 标志。
 *     例如某个攻击动画需要播放到第 5 帧时，才给敌人应用伤害什么的，就在该动作动画的第 5 帧上   
 *     设置一个 对象闪烁 。
 *     对象闪烁 可以设置多个，那么这个攻击就是多段攻击了。
 *     若未设置 对象闪烁 标志的攻击动画，那么在攻击动画第一帧时对敌人应用伤害。
 * =========================================================================================
 * 
 * 〓 动作动画的备注 〓
 * =========================================================================================
 * 1， 角色/敌人的动作动画，写在其备注里。
 * =========================================================================================
 * 2， 动作动画详细备注如下：
 *     A  待机动画备注:  <AB_walk:id>
 *        id: 动画ID。
 *     -------------------------------------------------------------------------------
 *     B  行走动画备注:  <AB_move:id>
 *        id: 动画ID。
 *        注: 未备注行走动画时，近身攻击将会直接闪现到对象面前。
 *     -------------------------------------------------------------------------------
 *     C  普通攻击动画备注:  <AB_attack:id>
 *        id: 动画ID。
 *     -------------------------------------------------------------------------------
 *     D  以武器类型区分的普通攻击动画备注:  <AB_attack(wId):id>
 *        wId: 武器类型ID。
 *        id: 动画ID。
 *        例：当角色装备武器类型ID为 2 的武器时，播放 55 号攻击动作动画，备注: <AB_attack2:55>    
 *     -------------------------------------------------------------------------------
 *     E  使用物理技能时的动画备注:  <AB_skill:id>
 *        id: 动画ID。
 *     -------------------------------------------------------------------------------
 *     F  使用魔法技能时的动画备注:  <AB_magic:id>
 *        id: 动画ID。
 *     -------------------------------------------------------------------------------
 *     G  使用特定技能(包括魔法技能)播放特定技能攻击动画备注: <AB_skill(skillId):id>
 *        skillId: 技能ID。
 *        id: 动画ID。
 *        例：当角色使用 10 号技能时，播放 45 号攻击动作动画，备注: <AB_skill10:45>    
 *     -------------------------------------------------------------------------------
 *     H  使用物品时的动画备注:  <AB_item:id>
 *        id: 动画ID。
 *     -------------------------------------------------------------------------------
 *     I  受伤动画备注: <AB_damage:id>
 *        id: 动画ID。
 *     -------------------------------------------------------------------------------
 *     J  防御动画备注: <AB_guard:id>
 *        id: 动画ID。
 *     -------------------------------------------------------------------------------
 *     K  闪避动画备注: <AB_evade:id>
 *        id: 动画ID。
 *     -------------------------------------------------------------------------------
 *     L  异常状态动画备注: <AB_abnormal:id>
 *        id: 动画ID。
 *     -------------------------------------------------------------------------------
 *     M  死亡动画备注: <AB_dead:id>
 *        id: 动画ID。
 *        注: 未备注死亡动画时，角色/敌人死亡将会消失。
 *            备注了死亡动画时，角色/敌人死亡时，死亡动画播放完后将会定格在最后一帧。
 *     -------------------------------------------------------------------------------
 *     N  死亡后复活起身动画备注: <AB_reborn:id>
 *        id: 动画ID。
 *     -------------------------------------------------------------------------------
 *     O  胜利动画备注: <AB_victory:id>
 *        id: 动画ID。
 * =========================================================================================
 * 3， 不使用近身攻击的技能，在技能里备注: <NoAttackClose>
 * =========================================================================================
 * 4， 角色/敌人动作动画宽度备注: <BattleImgWidth:n>
 *     n: 宽度值（像素）。
 * =========================================================================================
 * 5， 角色/敌人动作动画高度备注: <BattleImgHeight:n>
 *     n: 高度值（像素）。
 *  =========================================================================================
 * 6， 动作动画使用随机音效，在 动画名字 里备注: <RD>
 * =========================================================================================
 * 
 *
 * @param moveDuration
 * @type number
 * @text 移动时间
 * @desc 近身攻击目标时，移动到目标面前的时间（帧数）。
 * @default 60
 * 
 * @param centerPoint
 * @text 中心坐标
 * @desc 近身攻击目标为多个敌人时，攻击者移动到的画面中心坐标。
 *       格式：x,y
 * @default 408,312
 * 
 * @param actorX
 * @text 角色X坐标
 * @desc 角色战斗画面X坐标算式。
 *       常量： index  (角色在队伍中的位置序号，第一个为 0)
 * @default 600 + index * 32;
 * 
 * @param actorY
 * @text 角色Y坐标
 * @desc 角色战斗画面Y坐标算式。
 *       常量： index  (角色在队伍中的位置序号，第一个为 0)
 * @default 280 + index * 64;
 * 
 * 
 * 
*/
//=================================================================================================
;(() => {
//=================================================================================================
const parameters = PluginManager.parameters('XdRs_AnimationBattle');
//=================================================================================================
BattleManager.clearAnmSubject = function() {
    this._logWindow && this._logWindow.clearAnmSubject();
};
BattleManager.applyAnmStyleAction = function() {
    const anmId = this._action.item().animationId;
    this._targets.forEach(target => {
        this._logWindow.showAnimation(this._subject, [target], anmId);
        this.invokeAction(this._subject, target);
    });
};
BattleManager.onAnmStyleBattleActionEnd = function() {
    if (this._isAnmStyleAction) {
        this._isAnmStyleAction = false;
        this._targets = [];
    }
};
const XR_BattleManager_startAction = BattleManager.startAction;
BattleManager.startAction = function() {
    XR_BattleManager_startAction.call(this);
    this._isAnmStyleAction = this._subject.isAnmStyleAttack(this._action);
};
const XR_BattleManager_updateAction = BattleManager.updateAction;
BattleManager.updateAction = function() {
    !this._isAnmStyleAction && XR_BattleManager_updateAction.call(this);
};
//=================================================================================================
Game_Action.prototype.getCloseTargetPoint = function() {
    if (!this.isSkill() || this.isMagicSkill() || this.item().meta.NoAttackClose) return null;
    const targets = BattleManager._targets;
    if (targets.length > 0) {
        if (targets.some(t => t.constructor === this.subject().constructor)) return null;
        const result = targets.every(t => t === targets[0]);
        if (result) return targets[0].frontPoint(this.subject());
        else {
            const arr = parameters['centerPoint'].split(',').map(n => parseInt(n));
            return new Point(arr[0], arr[1]);
        }
    }
    return null;
};
//=================================================================================================
const XR_Game_BattlerBase_initMembers = Game_BattlerBase.prototype.initMembers;
Game_BattlerBase.prototype.initMembers = function() {
    XR_Game_BattlerBase_initMembers.call(this);
    this._battleAnms = {'walk': 0};
    this._anmActionType = 'walk';
    this._isAnmAttackBusy = false;
    this._isAttackActioning = false;
};
Game_BattlerBase.prototype.initBattleAnms = function(obj) {
    if (obj) {
        const meta = obj.meta, note = obj.note;
        const arr = Object.keys(Sprite_Actor.MOTIONS).concat(['attack', 'move', 'magic', 'reborn']);
        arr.forEach(type => {
            if (meta['AB_'+type]) {
                const anmId = parseInt(meta['AB_'+type]);
                if (type === 'move') {
                    this.registerBattleAnimation('moveA', anmId);
                    this.registerBattleAnimation('moveB', anmId);
                } else this.registerBattleAnimation(type, anmId);
            }
        });
        const wArr = note.match(/<AB_attack(\d+):(\d+)>/g);
        const sArr = note.match(/<AB_skill(\d+):(\d+)>/g);
        if (wArr) {
            wArr.forEach(tx => {
                tx.match(/<AB_attack(\d+):(\d+)>/);
                const wtypeId = parseInt(RegExp.$1);
                const anmId = parseInt(RegExp.$2);
                this.registerBattleAnimation('attack'+wtypeId, anmId);
            });
        }
        if (sArr) {
            sArr.forEach(tx => {
                tx.match(/<AB_skill(\d+):(\d+)>/);
                const skillId = parseInt(RegExp.$1);
                const anmId = parseInt(RegExp.$2);
                this.registerBattleAnimation('skill'+skillId, anmId);
            });
        }
    }
};
Game_BattlerBase.prototype.registerBattleAnimation = function(type, anmId) {
    if ($dataAnimations[anmId]) {
        this._battleAnms[type] = anmId;
    }
};
Game_BattlerBase.prototype.isAnimationBattle = function() {
    return this._battleAnms['walk'] > 0;
};
Game_BattlerBase.prototype.isAnimationBattleVisible = function() {
    return !this.isDead() || !!this._battleAnms['dead'];
};
Game_BattlerBase.prototype.isAnimationBattleMirror = function() {
    if (this.isEnemy()) return this._currentAnmAction !== 'moveB';
    return this._currentAnmAction === 'moveB';
};
Game_BattlerBase.prototype.isAttackTeleporting = function() {
    return !(/move/.test(this._anmActionType));
};
Game_BattlerBase.prototype.isAnmAttackBusy = function() {
    return this._isAnmAttackBusy;
};
Game_BattlerBase.prototype.isAttackActioning = function() {
    return ['attack','skill','magic'].some(type => {
        return this._anmActionType.contains(type);
    });
};
Game_BattlerBase.prototype.isMoveCloseTarget = function() {
    return this._currentAnmAction === 'moveA';
};
Game_BattlerBase.prototype.isAnmHoming = function() {
    return this._currentAnmAction === 'moveB';
};
Game_BattlerBase.prototype.isDefaultAnmAttack = function(action) {
    const item = action.item();
    const wId = this.weapons()[0] ? this.weapons()[0].wtypeId : 0;
    const canAttack = this._battleAnms['attack'] || this.hasWeaponTypeAnm(wId);
    if (action.isAttack()) return !canAttack;
    if (action.isSkill()) {
        if (this.hasSkillTypeAnm(item.id)) return false;
        const type = action.isMagicSkill() ? 'magic' : 'skill';
        return !this._battleAnms[type] && !canAttack;
    }
    if (DataManager.isItem(item)) return !this._battleAnms['item'];
    return false;
};
Game_BattlerBase.prototype.isLoopAnmAction = function() {
    return ['walk', 'move', 'guard', 'chant', 'victory'].some(type => {
        return this._anmActionType.contains(type);
    });
};
Game_BattlerBase.prototype.hasWeaponTypeAnm = function(wtypId) {
    return wtypId > 0 && !!this._battleAnms['attack'+wtypId];
};
Game_BattlerBase.prototype.hasSkillTypeAnm = function(skillId) {
    return skillId > 0 && !!this._battleAnms['skill'+skillId];
};
Game_BattlerBase.prototype.isAnmStyleAttack= function(action) {
    return this.isAnimationBattle() && !this.isDefaultAnmAttack(action);
};
Game_BattlerBase.prototype.currentBattleAnimationId = function() {
    return this._battleAnms[this._anmActionType];
};
Game_BattlerBase.prototype.reductionBattleAnimation = function() {
    const result = $gameParty.inBattle() && (this.isGuard() || this.isGuardWaiting());
    this.displayAnimationAction(result ? 'guard' : 'walk');
};
Game_BattlerBase.prototype.displayAnimationAction = function(type) {
    type = type === 'escape' ? 'moveB' : type;
    this._currentAnmAction = type;
    type = this._battleAnms[type] ? type : 'walk';
    this._anmActionType = type;
    if (this.isMoveCloseTarget()) {
        this._isAnmAttackBusy = true;
    }
};
Game_BattlerBase.prototype.onAnimationActionEnd = function() {
    if (!this.isLoopAnmAction() && !this.isDead()) {
        this.reductionBattleAnimation();
    }
};
Game_BattlerBase.prototype.onAnimationMoveEnd = function() {
    if (this.isAnmHoming()) {
        BattleManager.clearAnmSubject();
        this._isAnmAttackBusy = false;
    }
    !this.isAnmAttackBusy() && this.reductionBattleAnimation();
};
Game_BattlerBase.prototype.startAnmActionAttack = function(action) {
    if (action.isAttack()) this.performAttack();
    else this.performAction(action);
};
Game_BattlerBase.prototype.battleImgWidth = function() {
    return 64;
};
Game_BattlerBase.prototype.battleImgHeight = function() {
    return 64;
};
Game_BattlerBase.prototype.screenX = function() {
    return 0;
};
Game_BattlerBase.prototype.screenY = function() {
    return 0;
};
Game_BattlerBase.prototype.frontPoint = function(target) {
    const w = this.battleImgWidth() / 2;
    const tw = target.battleImgWidth() / 2;
    const x = this.screenX() + (this.isEnemy() ? w : -w) + (this.isEnemy() ? tw : -tw);
    return new Point(x, this.screenY());
};
//=================================================================================================
const XR_Game_Battler_requestMotion = Game_Battler.prototype.requestMotion;
Game_Battler.prototype.requestMotion = function(motionType) {
    XR_Game_Battler_requestMotion.call(this, motionType);
    motionType !== 'skill' && this.displayAnimationAction(motionType);
};
const XR_Game_Battler_isActing = Game_Battler.prototype.isActing;
Game_Battler.prototype.isActing = function() {
    return !this.isAnimationBattle() && XR_Game_Battler_isActing.call(this);
};
const XR_Game_Battler_isWeaponAnimationRequested = Game_Battler.prototype.isWeaponAnimationRequested;
Game_Battler.prototype.isWeaponAnimationRequested = function() {
    return !this.isAnimationBattle() && XR_Game_Battler_isWeaponAnimationRequested.call(this);
};
const XR_Game_Battler_refresh = Game_Battler.prototype.refresh;
Game_Battler.prototype.refresh = function() {
    XR_Game_Battler_refresh.call(this);
    if (this._currentAnmAction === 'dead' && !this.isDead()) {
        this.displayAnimationAction('reborn');
    }
};
const XR_Game_Battler_onBattleStart = Game_Battler.prototype.onBattleStart;
Game_Battler.prototype.onBattleStart = function() {
    XR_Game_Battler_onBattleStart.call(this);
    if (this.isAnimationBattle()) {
        const type = this.isDead() ? 'dead' : 'walk';
        this.displayAnimationAction(type);
    }
};
//=================================================================================================
const XR_Game_Actor_setup = Game_Actor.prototype.setup;
Game_Actor.prototype.setup = function(actorId) {
    XR_Game_Actor_setup.call(this, actorId);
    this.initBattleAnms(this.actor());
};
const XR_Game_Actor_performAttack = Game_Actor.prototype.performAttack;
Game_Actor.prototype.performAttack = function() {
    if (this.isAnimationBattle()) {
        const weapon = this.weapons()[0];
        const wtypeId = weapon ? weapon.wtypeId : 0;
        const result = this.hasWeaponTypeAnm(wtypeId);
        this.displayAnimationAction('attack'+(result ? wtypeId : ''));
    } else XR_Game_Actor_performAttack.call(this);
};
const XR_Game_Actor_performAction = Game_Actor.prototype.performAction;
Game_Actor.prototype.performAction = function(action) {
    if (this.isAnimationBattle() && action.isSkill()) {
        this.performAnmSkillAction(action);
    } else XR_Game_Actor_performAction.call(this, action);
};
Game_Actor.prototype.performAnmSkillAction = function(action) {
    const skillId = action.item().id;
    const result = this.hasSkillTypeAnm(skillId);
    if (result) this.displayAnimationAction('skill'+skillId);
    else {
        if (action.isMagicSkill()) this.displayAnimationAction('magic');
        else if (!!this._battleAnms['skill']) this.displayAnimationAction('skill');
        else this.performAttack();
    }  
};
const XR_Game_Actor_performDamage = Game_Actor.prototype.performDamage;
Game_Actor.prototype.performDamage = function() {
    if (this.isSpriteVisible() && this.isAnimationBattle()) {
        const type = this.isDead() ? 'dead' : 'damage';
        this.displayAnimationAction(type);
        !this.isDead() && SoundManager.playActorDamage();
    } else XR_Game_Actor_performDamage.call(this);
};
Game_Actor.prototype.screenX = function() {
    const mx = this.screenMetaX();
    if (!mx) {
        const index = this.index();
       // try { return eval(parameters['actorX']); } //600 + index * 32
        try { return eval(600 + index * 52); } //初始值600 + index * 32，角色横向间距

        catch (e) { console.error('【全动画战斗】角色战斗位置（X坐标）书写有误！'); }
    }
    return mx;
};
Game_Actor.prototype.screenY = function() {
    const my = this.screenMetaY();
    if (!my) {
        const index = this.index();
        try { return eval(parameters['actorY']); } 
        catch (e) { console.error('【全动画战斗】角色战斗位置（Y坐标）书写有误！'); }
    }
    return my;
};
Game_Actor.prototype.screenMetaX = function() {
    return parseInt(this.actor().meta.BattleX) || 0;
};
Game_Actor.prototype.screenMetaY = function() {
    return parseInt(this.actor().meta.BattleY) || 0;
};
Game_Actor.prototype.battleImgWidth = function() {
    const w = parseInt(this.actor().meta.BattleImgWidth);
    return w || Game_Battler.prototype.battleImgWidth.call(this);
};
Game_Actor.prototype.battleImgHeight = function() {
    const h = parseInt(this.actor().meta.BattleImgHeight);
    return h || Game_Battler.prototype.battleImgHeight.call(this);
};
//=================================================================================================
const XR_Game_Enemy_setup = Game_Enemy.prototype.setup;
Game_Enemy.prototype.setup = function(enemyId, x, y) {
    XR_Game_Enemy_setup.call(this, enemyId, x, y);
    this.initBattleAnms(this.enemy());
};
Game_Enemy.prototype.weapons = function() {
    return [];
};
Game_Enemy.prototype.performAttack = function() {
    if (this.isAnimationBattle()) {
        this.displayAnimationAction('attack');
    }
};
const XR_Game_Enemy_performAction = Game_Enemy.prototype.performAction;
Game_Enemy.prototype.performAction = function(action) {
    if (!this.isAnimationBattle()) XR_Game_Enemy_performAction.call(this, action);
    else Game_Actor.prototype.performAction.call(this, action);
};
const XR_Game_Enemy_performDamage = Game_Enemy.prototype.performDamage;
Game_Enemy.prototype.performDamage = function() {
    if (!this.isAnimationBattle()) XR_Game_Enemy_performDamage.call(this);
    else {
        SoundManager.playEnemyDamage();
        const type = this.isDead() ? 'dead' : 'damage';
        this.displayAnimationAction(type);
    }
};
Game_Enemy.prototype.performAnmSkillAction = function(action) {
    Game_Actor.prototype.performAnmSkillAction.call(this, action);
};
Game_Enemy.prototype.battleImgWidth = function() {
    const w = parseInt(this.enemy().meta.BattleImgWidth);
    return w || Game_Battler.prototype.battleImgWidth.call(this);
};
Game_Enemy.prototype.battleImgHeight = function() {
    const h = parseInt(this.enemy().meta.BattleImgHeight);
    return h || Game_Battler.prototype.battleImgHeight.call(this);
};
//=================================================================================================
Sprite_Battler.prototype.isUseAnmBattle = function() {
    return !!this._battler && this._battler.isAnimationBattle();
};
Sprite_Battler.prototype.isAnmAttackTiming = function() {
    return this._anmBattleSprite && this._anmBattleSprite.isAnmAttackTiming();
};
Sprite_Battler.prototype.closeAnmAttackTimingPopup = function() {
    return this._anmBattleSprite && this._anmBattleSprite.closeAnmAttackTimingPopup();
};
const XR_Sprite_Battler_setBlendColor = Sprite_Battler.prototype.setBlendColor;
Sprite_Battler.prototype.setBlendColor = function(color) {
    XR_Sprite_Battler_setBlendColor.call(this, color);
    this._anmBattleSprite && this._anmBattleSprite.setBlendColor(color);
};
Sprite_Battler.prototype.check = function(target) {
    return this._battler === target;
};
Sprite_Battler.prototype.hemisphereType = function() {
    return this.x >= (Graphics.boxWidth / 2) ? 'R' : 'L';
};
Sprite_Battler.prototype.startAnmStyleMove = function(x, y, duration, targetY) {
    if (this.isUseAnmBattle()) {
        this._anmTargetY = targetY;
        this._lastHemisphereType = this.hemisphereType();
        this.startMove(x, y , duration);
    }
};
const XR_Sprite_Battler_onMoveEnd = Sprite_Battler.prototype.onMoveEnd;
Sprite_Battler.prototype.onMoveEnd = function() {
    XR_Sprite_Battler_onMoveEnd.call(this);
    this._anmTargetY = null;
    if (this.isUseAnmBattle()) {
        this._battler.onAnimationMoveEnd();
    }
};
const XR_Sprite_Battler_update = Sprite_Battler.prototype.update;
Sprite_Battler.prototype.update = function() {
    XR_Sprite_Battler_update.call(this);
    this.updateAnmBattle();
};
const XR_Sprite_Battler_updateFrame = Sprite_Battler.prototype.updateFrame;
Sprite_Battler.prototype.updateFrame = function() {
    !this.isUseAnmBattle() && XR_Sprite_Battler_updateFrame.call(this);
};
const XR_Sprite_Battler_updateMove = Sprite_Battler.prototype.updateMove;
Sprite_Battler.prototype.updateMove = function() {
    XR_Sprite_Battler_updateMove.call(this);
    if (this._movementDuration > 0 && this.isUseAnmBattle() && !!this._anmTargetY) {
        if (this._lastHemisphereType !== this.hemisphereType()) {
            this.sortVision && this.sortVision(this, this._anmTargetY);
            this._anmTargetY = null;
        }
    }
};
Sprite_Battler.prototype.updateAnmBattle = function() {
    if (this._anmBattleSprite) {
        if (!this.isUseAnmBattle()) {
            this.removeChild(this._anmBattleSprite);
            this._anmBattleSprite = null;
        }
    } else {
        if (this.isUseAnmBattle()) {
            this._anmBattleSprite = new Sprite_AnimationBattle(this._battler, this);
            this.addChild(this._anmBattleSprite);
        }
    }
};
Sprite_Battler.prototype.inHomePosition = function() {
    if (this.isUseAnmBattle() && this._battler.isAnmAttackBusy()) return true;
    return this._offsetX === 0 && this._offsetY === 0;
};
//=================================================================================================
const XR_Sprite_Actor_setBattler = Sprite_Actor.prototype.setBattler;
Sprite_Actor.prototype.setBattler = function(battler) {
    const result = this._actor !== battler;
    XR_Sprite_Actor_setBattler.call(this, battler);
    result && this.setupAnmStyle();
};
Sprite_Actor.prototype.setupAnmStyle = function() {
    if (this.isUseAnmBattle()) {
        const w = this._actor.battleImgWidth();
        const h = this._actor.battleImgHeight();
        this._mainSprite.bitmap = new Bitmap(w, h);
        this._shadowSprite.bitmap = new Bitmap(32, 32);
        this._stateSprite.y = -h + 96;
    } else {
        this._stateSprite.y = 0;
        this._shadowSprite.bitmap = ImageManager.loadSystem('Shadow2');
    }
};
const XR_Sprite_Actor_createShadowSprite = Sprite_Actor.prototype.createShadowSprite;
Sprite_Actor.prototype.createShadowSprite = function() {
    XR_Sprite_Actor_createShadowSprite.call(this);
    if (this.isUseAnmBattle()) {
        this._shadowSprite.bitmap = new Bitmap(32, 32);
    }
};
const XR_Sprite_Actor_moveToStartPosition = Sprite_Actor.prototype.moveToStartPosition;
Sprite_Actor.prototype.moveToStartPosition = function() {
    if (this.isUseAnmBattle()) {
        const x = this._actor.isActor() ? 300 : 0;
        this.startMove(x, 0, 0);
    } else XR_Sprite_Actor_moveToStartPosition.call(this);
};
const XR_Sprite_Actor_startMotion = Sprite_Actor.prototype.startMotion;
Sprite_Actor.prototype.startMotion = function(motionType) {
    XR_Sprite_Actor_startMotion.call(this, motionType);
    if (this.isUseAnmBattle()) {
        this._battler.displayAnimationAction(motionType);
    }
};
const XR_Sprite_Actor_updateFrame = Sprite_Actor.prototype.updateFrame;
Sprite_Actor.prototype.updateFrame = function() {
    !this.isUseAnmBattle() && XR_Sprite_Actor_updateFrame.call(this);
};
const XR_Sprite_Actor_updateBitmap = Sprite_Actor.prototype.updateBitmap;
Sprite_Actor.prototype.updateBitmap = function() {
    !this.isUseAnmBattle() && XR_Sprite_Actor_updateBitmap.call(this);
};
Sprite_Actor.prototype.setActorHome = function(index) {
    if (this._actor) {
        this.setHome(this._actor.screenX(), this._actor.screenY());
    }
};
Sprite_Actor.prototype.stepForward = function() {
    //禁止选中角色时前移效果
    //const x = this._actor.isActor() ? -48 : 48;
    //this.startMove(x, 0, 12);
};
const XR_Sprite_Actor_retreat = Sprite_Actor.prototype.retreat;
Sprite_Actor.prototype.retreat = function() {
    if (this.isUseAnmBattle()) {
        const x = this._actor.isActor() ? 500 : 0;
        this.startMove(x, 0, 30);
    } else XR_Sprite_Actor_retreat.call(this);
};
//=================================================================================================
function Sprite_AnimationBattle() {
    this.initialize.apply(this, arguments);
}
Sprite_AnimationBattle.prototype = Object.create(Sprite_AnimationMV.prototype);
Sprite_AnimationBattle.prototype.constructor = Sprite_AnimationBattle;
Sprite_AnimationBattle.prototype.initialize = function(battle, target) {
    this._battle = battle;
    this._targets = [target];
    this._cellSprites = [];
    this._screenFlashSprite = null;
    Sprite_AnimationMV.prototype.initialize.call(this);
    this.restart(battle.isDead());
    this.setupBattlerDeadStyle();
};
Sprite_AnimationBattle.prototype.initMembers = function() {
    this._animation = null;
    this._mirror = false;
    this._lock = false;
    this._delay = 0;
    this._rate = 4;
    this._duration = 0;
    this._screenFlashDuration = 0;
    this._hidingDuration = 0;
    this._bitmap1 = null;
    this._bitmap2 = null;
    this._duplicated = false;
    this.closeAnmAttackTimingPopup();
};
Sprite_AnimationBattle.prototype.isAttackStyle = function() {
    return this._battle && this._battle.isAttackActioning();
};
Sprite_AnimationBattle.prototype.isAnmAttackTiming = function() {
    return this._attackTiming;
};
Sprite_AnimationBattle.prototype.isRandVoice = function() {
    return this._animation && /<RD>/.test(this._animation.name);
};
Sprite_AnimationBattle.prototype.closeAnmAttackTimingPopup = function() {
    this._attackTiming = false;
};
Sprite_AnimationBattle.prototype.restart = function(wasDead) {
    this.initMembers();
    this._anmId = this._battle.currentBattleAnimationId();
    this._mirror = this._battle.isAnimationBattleMirror();
    this._animation = $dataAnimations[this._anmId];
    this._delay = 0;
    this.setupRate();
    this.setupDuration();
    this.loadBitmaps();
    this.createCellSprites();
    this.playSetingVoice(wasDead);
    this.checkAttackTiming();
};
Sprite_AnimationBattle.prototype.playSetingVoice = function(wasDead) {
    if (!wasDead && this.isRandVoice()) {
        const arr = this._animation.timings.filter(tm => !!tm.se).map(tm => tm.se);
        const se = arr[Math.randomInt(arr.length)];
        se && AudioManager.playSe(se);
    }
};
Sprite_AnimationBattle.prototype.checkAttackTiming = function() {
    if (this.isAttackStyle()) {
        this._attackTiming = !this._animation.timings.some(tm => tm.flashScope === 1); 
    }
};
Sprite_AnimationBattle.prototype.setupBattlerDeadStyle = function() {
    if (this._battle.isDead() && this._animation) {
        this._lock = true;
        this._duration = 1;
        this.updateFrame();
    }
};
Sprite_AnimationBattle.prototype.createCellSprites = function() {
    if (this._cellSprites.length === 0) {
        Sprite_AnimationMV.prototype.createCellSprites.call(this);
    }
};
Sprite_AnimationBattle.prototype.createScreenFlashSprite = function() {
    if (!this._screenFlashSprite) {
        Sprite_AnimationMV.prototype.createScreenFlashSprite.call(this);
    }
};
Sprite_AnimationBattle.prototype.setBlendColor = function(color) {
    Sprite_AnimationMV.prototype.setBlendColor.call(this, color);
    for (const s of this._cellSprites) {
        s.setBlendColor(color);
    }
};
Sprite_AnimationBattle.prototype.onActionEnd = function() {
    this._battle.onAnimationActionEnd();
    if (this._battle.isDead()) this._lock = true;
    else this.restart();
};
Sprite_AnimationBattle.prototype.processTimingData = function(timing) {
    if (!this.isRandVoice() || !timing.se) {
        Sprite_AnimationMV.prototype.processTimingData.call(this, timing);
        if (this.isAttackStyle() && timing.flashScope === 1) {
            this._attackTiming = true;
        }
    }
};
Sprite_AnimationBattle.prototype.startFlash = function(color, duration) {
};
Sprite_AnimationBattle.prototype.update = function() {
    this.updateVisibility();
    this.updateCurrentAnm();
    if (!this._lock) {
        Sprite_AnimationMV.prototype.update.call(this);
    }
};
Sprite_AnimationBattle.prototype.updatePosition = function() {
};
Sprite_AnimationBattle.prototype.updateFlash = function() {
};
Sprite_AnimationBattle.prototype.updateMain = function() {
    Sprite_AnimationMV.prototype.updateMain.call(this);
    if (this._duration <= 0) this.onActionEnd();
};
Sprite_AnimationBattle.prototype.updateVisibility = function() {
    if (this._battle) {
        this.visible = this._battle.isSpriteVisible() && this._battle.isAnimationBattleVisible();
    } else this.visible = false;
};
Sprite_AnimationBattle.prototype.updateCurrentAnm = function() {
    if (this._anmId !== this._battle.currentBattleAnimationId()) {
        this.restart();
    }
};
//=================================================================================================
const XR_Spriteset_Battle_createLowerLayer = Spriteset_Battle.prototype.createLowerLayer
Spriteset_Battle.prototype.createLowerLayer = function() {
    XR_Spriteset_Battle_createLowerLayer.call(this);
    this.setSpritesAnmSortMehod();
};
Spriteset_Battle.prototype.createEnemies = function() {
    const enemies = $gameTroop.members();
    const sprites = [];
    for (let i = 0; i < enemies.length; i++) {
        let result = enemies[i].isAnimationBattle();
        sprites[i] = new (result ? Sprite_Actor : Sprite_Enemy)(enemies[i]);
    }
    sprites.sort(this.compareEnemySprite.bind(this));
    for (let j = 0; j < sprites.length; j++) {
        this._battleField.addChild(sprites[j]);
    }
    this._enemySprites = sprites;
};
Spriteset_Battle.prototype.setSpritesAnmSortMehod = function() {
    this.battlerSprites().forEach(s => {
        s.sortVision = this.sortAnmSpriteVision.bind(this);
    });
};
Spriteset_Battle.prototype.sortAnmSpriteVision = function(sprite, targetY) {
    const sprites = this.battlerSprites().sort((a, b) => {
        const y1 = a === sprite ? targetY : a.y-50;//这里-50，让攻击者层级显示在上层
        const y2 = b === sprite ? targetY : b.y;
        return y1 - y2;
    });
    sprites.forEach(s => {
        this._battleField.removeChild(s);
        this._battleField.addChild(s);
    });
};
//=================================================================================================
const XR_Window_BattleLog_push = Window_BattleLog.prototype.push;
Window_BattleLog.prototype.push = function(methodName) {
    if (BattleManager._isAnmStyleAction) {
        if (methodName !== 'waitForEffect' && this[methodName]) {
            const args = Array.prototype.slice.call(arguments, 1);
            this[methodName].apply(this, args);
        }
    } else XR_Window_BattleLog_push.apply(this, arguments);
};
const XR_Window_BattleLog_updateWaitMode = Window_BattleLog.prototype.updateWaitMode;
Window_BattleLog.prototype.updateWaitMode = function() {
    return this.updateAnmBattleWait() || XR_Window_BattleLog_updateWaitMode.call(this);
};
Window_BattleLog.prototype.updateAnmBattleWait = function() {
    let result = false;
    if (this._subject && ['anmMoveA','anmAttack','anmMoveB'].contains(this._waitMode)) {
        if (this._waitMode === 'anmMoveA') {
            result = this._subject.isMoveCloseTarget();
        } else if (this._waitMode === 'anmAttack') {
            result = this._subject.isAttackActioning();
            if (result) {
                if (this._anmSprite.isAnmAttackTiming()) {
                    BattleManager.applyAnmStyleAction();
                    this._anmSprite.closeAnmAttackTimingPopup();
                }
            } else BattleManager.onAnmStyleBattleActionEnd();
        } else if (this._waitMode === 'anmMoveB') {
            result = this._subject.isAnmHoming();
        }
        if (!result) this._waitMode = '';
    }
    return result;
};
Window_BattleLog.prototype.clearAnmSubject = function() {
    this._subject = null;
    this._anmSprite = null;
    this._anmMoveDuration = 0;
};
const XR_Window_BattleLog_startAction = Window_BattleLog.prototype.startAction;
Window_BattleLog.prototype.startAction = function(subject, action, targets) {
    if (subject.isAnmStyleAttack(action)) {
        this._subject = subject;
        this._anmSprite = this._spriteset.findTargetSprite(subject);
        this.displayAction(subject, action.item());
        this.push('performActionStart', subject, action);
        this.push('anmMoveA', action);
        this.push('anmAttack', action);
        this.push('anmMoveB');
    } else XR_Window_BattleLog_startAction.call(this, subject, action, targets);
};
Window_BattleLog.prototype.anmMoveA = function(action) {
    const p = action.getCloseTargetPoint();
    if (p) {
        this.setWaitMode('anmMoveA');
        this._subject.displayAnimationAction('moveA');      
        this._anmMoveDuration = parseInt(20);//这里是近身攻击移动速度
        if (this._subject.isAttackTeleporting()) this._anmMoveDuration = 1;
        const x = p.x - this._subject.screenX();
        const y = p.y - this._subject.screenY();
        this._anmSprite.startAnmStyleMove(x, y, this._anmMoveDuration, p.y);
    }
};
Window_BattleLog.prototype.anmAttack = function(action) {
    if (!action.isGuard()) {
        this.setWaitMode('anmAttack');
        this._subject.startAnmActionAttack(action);
    }
    if (!this._subject.isAttackActioning()) {
        BattleManager.applyAnmStyleAction();
    }
};
Window_BattleLog.prototype.anmMoveB = function() {
    if (this._anmMoveDuration > 0) {
        this.setWaitMode('anmMoveB');
        this._subject.displayAnimationAction('moveB');
        this._anmSprite.startAnmStyleMove(0, 0, this._anmMoveDuration, this._subject.screenY());
    } else {
        this.clearAnmSubject();
        BattleManager.onAnmStyleBattleActionEnd();
    }
};
//=================================================================================================
})();
//=================================================================================================
// end
//=================================================================================================