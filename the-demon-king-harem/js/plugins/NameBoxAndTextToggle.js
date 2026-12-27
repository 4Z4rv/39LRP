//=============================================================================
// NameBoxAndTextToggle.js
//=============================================================================
/*:
 * @target MZ
 * @plugindesc 名称框+消息文本 整体隐藏/显示切换（右键隐藏，任意键切换）
 * @author Grok 协助编写（修复版）
 * @help
 * 功能：
 * - 鼠标右键点击：隐藏名称窗口 + 消息文本（内容整体消失）
 * - 按任意键或鼠标左键点击：切换 显示/隐藏 状态
 * - 新对话开始时自动恢复显示
 * 
 * 已修复 TypeError: this.hasText is not a function
 * 与 DarkPlasma_NameWindow 等插件完全兼容。
 */

(() => {
  'use strict';

  // 当前是否隐藏内容（名称框 + 消息文本 + 选择肢等）
  let contentHidden = false;

  // 判断消息窗口是否正在显示文本（MZ 正确方式）
  Window_Message.prototype.isShowingText = function () {
    return this._textState !== null;
  };

  // 重写名称窗口刷新
  const _Window_NameBox_refresh = Window_NameBox.prototype.refresh;
  Window_NameBox.prototype.refresh = function () {
    if (contentHidden) {
      this.contents.clear();
      this.hide();
    } else {
      _Window_NameBox_refresh.call(this);
      this.show();
    }
  };

  // 重写消息文本刷新
  const _Window_Message_refreshText = Window_Message.prototype.refreshText;
  Window_Message.prototype.refreshText = function () {
    if (contentHidden) {
      this.contents.clear();
    } else {
      _Window_Message_refreshText.call(this);
    }
  };

  // 选择肢窗口
  const _Window_ChoiceList_refresh = Window_ChoiceList.prototype.refresh;
  Window_ChoiceList.prototype.refresh = function () {
    if (contentHidden) {
      this.contents.clear();
      this.hide();
    } else {
      _Window_ChoiceList_refresh.call(this);
      this.show();
    }
  };

  // 数字输入窗口
  const _Window_NumberInput_refresh = Window_NumberInput.prototype.refresh;
  Window_NumberInput.prototype.refresh = function () {
    if (contentHidden) {
      this.contents.clear();
      this.hide();
    } else {
      _Window_NumberInput_refresh.call(this);
      this.show();
    }
  };

  // 统一刷新所有相关部分
  Window_Message.prototype.refreshAllParts = function () {
    if (this._nameWindow) this._nameWindow.refresh();
    this.refreshText();
    if (this._choiceWindow) this._choiceWindow.refresh();
    if (this._numberWindow) this._numberWindow.refresh();
    this.updateBackground(); // 保持背景正常
  };

  // 更新输入检测
  const _Window_Message_update = Window_Message.prototype.update;
  Window_Message.prototype.update = function () {
    _Window_Message_update.call(this);

    // 只有在消息窗口打开且有内容（文本或名称框）时才响应
    if (this.isOpen() && (this.isShowingText() || $gameMessage.speakerName())) {

      // 鼠标右键：仅隐藏（不推进对话）
      if (TouchInput.isCancelled()) {
        if (!contentHidden) {
          contentHidden = true;
          this.refreshAllParts();
        }
        TouchInput.clear(); // 消耗右键输入，防止触发取消事件
        return; // 提前返回，避免后续输入处理推进对话
      }

      // 任意键盘键按下 或 鼠标左键点击：切换显示状态
      if (Input.isTriggered('ok') || 
          Input.isTriggered('cancel') || 
          Object.keys(Input._currentState).some(key => Input.isTriggered(key)) ||
          TouchInput.isTriggered()) {
        
        contentHidden = !contentHidden;
        this.refreshAllParts();

        // 可选：消耗输入，防止按键同时推进对话
        // 如果你希望隐藏后还能正常点下一步，请注释掉下面两行
        Input.clear();
        TouchInput.clear();
      }
    }
  };

  // 新消息开始时恢复显示
  const _Window_Message_startMessage = Window_Message.prototype.startMessage;
  Window_Message.prototype.startMessage = function () {
    contentHidden = false;
    _Window_Message_startMessage.call(this);
  };

  // 消息结束时也重置（保险）
  const _Window_Message_terminateMessage = Window_Message.prototype.terminateMessage;
  Window_Message.prototype.terminateMessage = function () {
    contentHidden = false;
    _Window_Message_terminateMessage.call(this);
  };

})();