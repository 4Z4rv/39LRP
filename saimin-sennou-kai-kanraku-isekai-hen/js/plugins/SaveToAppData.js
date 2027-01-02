/*:
 * @target MZ
 * @plugindesc セーブを %APPDATA%\催眠洗脳改～完堕ち異世界編～\save に保存する（ゲームフォルダが書き込めない環境でも保存できる）
 */
(() => {
    if (!Utils.isNwjs()) return;
    try {
        const fs = require("fs"), path = require("path");
        const base = process.env.APPDATA || process.env.LOCALAPPDATA;
        if (!base) return;
        const dir = path.join(base, "催眠洗脳改～完堕ち異世界編～", "save");
        fs.mkdirSync(dir, { recursive: true });
        const test = path.join(dir, ".write_test"); fs.writeFileSync(test, "1"); fs.unlinkSync(test);
        const old = path.join(path.dirname(process.mainModule.filename), "save");
        try {
            if (fs.existsSync(old) && fs.readdirSync(dir).length === 0) {
                for (const f of fs.readdirSync(old)) if (/\.rmmzsave$/.test(f)) fs.copyFileSync(path.join(old, f), path.join(dir, f));
            }
        } catch (e) {}
        StorageManager.fileDirectoryPath = () => dir + path.sep;
    } catch (e) { console.warn("SaveToAppData: ゲームフォルダの save に保存します", e); }
})();
    