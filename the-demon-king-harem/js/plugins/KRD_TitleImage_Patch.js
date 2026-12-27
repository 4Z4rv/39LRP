/*:
 * @target MZ
 * @plugindesc 针对 KRD_MULTILINGUAL 的标题画面图片动态刷新补丁
 * @author AI Assistant
 *
 * @help KRD_TitleImage_Patch.js
 * * 自动根据 KRD 多语言插件的选择来切换 titles1 文件夹下的图片：
 * 语言索引 0 -> Bigtree1
 * 语言索引 1 -> Bigtree3
 * 语言索引 2 -> Bigtree2
 * 语言索引 3 -> Bigtree4
 */

(() => {
    "use strict";

    // 语言索引与图片文件名的映射表
    const TITLE_MAP = {
        0: "Bigtree1",
        1: "Bigtree3",
        2: "Bigtree2",
        3: "Bigtree4"
    };

    // 获取当前语言对应的图片名称
    function getTitleImageByLanguage() {
        // 如果 ConfigManager.multilingual 未定义，默认使用第 0 种语言
        const langIndex = (typeof ConfigManager.multilingual !== 'undefined') ? ConfigManager.multilingual : 0;
        return TITLE_MAP[langIndex] || "Bigtree1";
    }

    // 核心逻辑：刷新标题画面背景的方法
    function refreshTitleBackground(scene) {
        if (scene && scene instanceof Scene_Title && scene._backSprite1) {
            const imageName = getTitleImageByLanguage();
            scene._backSprite1.bitmap = ImageManager.loadTitle1(imageName);
        }
    }

    // 1. 游戏启动/进入标题画面时执行
    const _Scene_Title_createBackground = Scene_Title.prototype.createBackground;
    Scene_Title.prototype.createBackground = function() {
        _Scene_Title_createBackground.call(this);
        // 根据当前的语言配置覆盖默认的 Title1 图片
        refreshTitleBackground(this);
    };

    // 2. 当在选项（Options）界面中切换语言时，立刻实时刷新标题画面背景
    const _Window_Options_setConfigValue = Window_Options.prototype.setConfigValue;
    Window_Options.prototype.setConfigValue = function(symbol, value) {
        _Window_Options_setConfigValue.call(this, ...arguments);
        
        // 如果修改的是多语言选项，并且当前正好在标题画面的 Option 中
        if (symbol === "multilingual" && SceneManager._scene instanceof Scene_Options) {
            // 找到上一层的标题画面并执行刷新
            if (SceneManager._previousClass === Scene_Title) {
                // 利用 MZ 的后台场景缓冲刷新图片
                const titleScene = SceneManager._backgroundBitmap; 
                // 为了确保万无一失，我们在退出 Option 界面时也会强制刷新，见下方逻辑
            }
        }
    };

    // 3. 当关闭 Option 界面返回标题画面时刷新
    const _Scene_Options_terminate = Scene_Options.prototype.terminate;
    Scene_Options.prototype.terminate = function() {
        _Scene_Options_terminate.call(this);
        
        if (SceneManager._previousClass === Scene_Title) {
            // 稍微延迟 10 毫秒，确保场景已经完全切换回 Scene_Title
            setTimeout(() => {
                refreshTitleBackground(SceneManager._scene);
            }, 10);
        }
    };

})();