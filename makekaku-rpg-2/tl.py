#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
tl.py [path] -e    tách text ra lang.txt (cùng thư mục với tl.py)
tl.py [path] -i    nhập lang.txt đã dịch vào game
"""
import json
import os
import re
import sys

JOIN = "⤦"
LANG = os.path.join(os.path.dirname(os.path.abspath(__file__)), "lang.txt")
JAPANESE = re.compile(r"[\u3040-\u30ff\u3400-\u9fff\uff66-\uff9f]")
ID_LINE = re.compile(r"^\s*\[(\d+)\] ?(.*)$")
CODES = re.compile(r"%\d|\\[A-Za-z]+(?:\[\d+\])?|\\[{}$.|!><^\\]")
PLUGIN_TEXT_KEY = re.compile(r"text|message|msg|title|desc|help|caption|label", re.I)

# Các trường hiển thị cho người chơi trong database
DATABASE = {
    "Actors.json": ("name", "nickname", "profile"),
    "Classes.json": ("name",),
    "Skills.json": ("name", "description", "message1", "message2"),
    "Items.json": ("name", "description"),
    "Weapons.json": ("name", "description"),
    "Armors.json": ("name", "description"),
    "Enemies.json": ("name",),
    "States.json": ("name", "message1", "message2", "message3", "message4"),
}


class Extractor:
    """Duyệt dữ liệu theo thứ tự cố định. -e và -i dùng chung nên id luôn khớp."""

    def __init__(self, translations=None):
        self.tr = translations or {}
        self.texts = []      # text gốc (đang có trong game), vị trí i = id i+1
        self.changed = False
        self.warnings = []   # chỗ có chữ Nhật nằm trong code, không tự tách

    def take(self, text):
        """Đăng ký 1 đoạn text, trả về bản dịch nếu có, không thì giữ nguyên."""
        self.texts.append(text)
        new = self.tr.get(len(self.texts))
        if new is None or not new.strip() or new == flatten(text):
            return text
        new = re.sub(" *%s *" % JOIN, "\n", new)
        if new != text:
            self.changed = True
        return new

    def field(self, obj, key):
        value = obj[key] if isinstance(obj, list) else obj.get(key)
        if isinstance(value, str) and value.strip():
            obj[key] = self.take(value)

    def event_list(self, cmds, where):
        out = []
        choices = {}  # indent -> danh sách lựa chọn đã dịch
        i = 0
        while i < len(cmds):
            cmd = cmds[i]
            code, p = cmd.get("code"), cmd.get("parameters", [])
            indent = cmd.get("indent", 0)

            if code in (401, 405):  # thoại / chữ chạy: gộp cả khối thành 1 id
                j = i
                while (j < len(cmds) and cmds[j].get("code") == code
                       and cmds[j].get("indent", 0) == indent):
                    j += 1
                block = cmds[i:j]
                old = "\n".join(c["parameters"][0] for c in block)
                new = self.take(old) if old.strip() else old
                if new == old:
                    out.extend(block)
                else:
                    out.extend({"code": code, "indent": indent, "parameters": [line]}
                               for line in new.split("\n"))
                i = j
                continue

            if code == 101 and len(p) > 4:          # tên người nói (MZ)
                self.field(p, 4)
            elif code == 102:                        # lựa chọn
                for k in range(len(p[0])):
                    self.field(p[0], k)
                choices[indent] = p[0]
            elif code == 402:                        # nhánh lựa chọn: khớp với 102
                options = choices.get(indent, [])
                if len(p) > 1 and p[0] < len(options):
                    p[1] = options[p[0]]
            elif code in (320, 324, 325):            # đổi tên / biệt danh / tiểu sử
                self.field(p, 1)
            elif code == 357 and len(p) > 3 and isinstance(p[3], dict):
                for key, value in p[3].items():
                    if PLUGIN_TEXT_KEY.search(key):
                        self.field(p[3], key)
                    elif isinstance(value, str) and JAPANESE.search(value):
                        self.warnings.append("%s: lệnh plugin %s.%s = %s" % (where, p[0], key, value))
            elif code in (355, 655, 356) or (code == 122 and len(p) > 4 and p[3] == 4) \
                    or (code == 111 and p and p[0] == 12):
                raw = json.dumps(p, ensure_ascii=False)
                if JAPANESE.search(raw):
                    self.warnings.append("%s: script %s" % (where, raw))
            out.append(cmd)
            i += 1
        cmds[:] = out

    def run(self, name, data):
        if name in DATABASE:
            for obj in data:
                if obj:
                    for key in DATABASE[name]:
                        self.field(obj, key)
        elif name == "System.json":
            self.field(data, "gameTitle")
            self.field(data, "currencyUnit")
            for key in ("elements", "skillTypes", "weaponTypes", "armorTypes", "equipTypes"):
                for i in range(len(data.get(key, []))):
                    self.field(data[key], i)
            terms = data.get("terms", {})
            for key in ("basic", "commands", "params"):
                for i in range(len(terms.get(key, []))):
                    self.field(terms[key], i)
            for key in terms.get("messages", {}):
                self.field(terms["messages"], key)
        elif name == "CommonEvents.json":
            for ev in data:
                if ev:
                    self.event_list(ev["list"], "%s #%d" % (name, ev["id"]))
        elif name == "Troops.json":
            for troop in data:
                if troop:
                    for page in troop["pages"]:
                        self.event_list(page["list"], "%s #%d" % (name, troop["id"]))
        else:  # MapXXX.json
            self.field(data, "displayName")
            for ev in data.get("events", []):
                if ev:
                    for page in ev["pages"]:
                        self.event_list(page["list"], "%s event #%d" % (name, ev["id"]))


def flatten(text):
    return text.replace("\r\n", "\n").replace("\n", JOIN)


def find_data_dir(path):
    for sub in ("", "data", os.path.join("www", "data")):
        folder = os.path.join(path, sub)
        if os.path.isfile(os.path.join(folder, "System.json")):
            return folder
    sys.exit("Lỗi: không tìm thấy thư mục data (có System.json) trong: " + path)


def data_files(folder):
    names = os.listdir(folder)
    fixed = ["System.json"] + list(DATABASE) + ["CommonEvents.json", "Troops.json"]
    maps = sorted(n for n in names if re.match(r"^Map\d+\.json$", n))
    return [n for n in fixed if n in names] + maps


def process(folder, translations=None):
    ex = Extractor(translations)
    changed = {}
    for name in data_files(folder):
        with open(os.path.join(folder, name), encoding="utf-8-sig") as f:
            data = json.load(f)
        ex.changed = False
        try:
            ex.run(name, data)
        except (KeyError, IndexError, TypeError, AttributeError) as err:
            sys.exit("Lỗi: cấu trúc file %s không đúng (%r)" % (name, err))
        if ex.changed:
            changed[name] = data
    return ex, changed


def dump(data):
    def compact(value):
        return json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    if isinstance(data, list):  # giữ kiểu mỗi mục 1 dòng như RPG Maker
        return "[\n" + ",\n".join(compact(v) for v in data) + "\n]"
    return compact(data)


def export(folder):
    ex, _ = process(folder)
    with open(LANG, "w", encoding="utf-8", newline="\n") as f:
        for i, text in enumerate(ex.texts, 1):
            f.write("[%d] %s\n" % (i, flatten(text)))
    print("Đã tách %d đoạn -> %s" % (len(ex.texts), LANG))
    show("CẢNH BÁO: chữ Nhật nằm trong script/plugin, KHÔNG tách (sửa tay nếu cần)", ex.warnings)


def read_lang():
    if not os.path.isfile(LANG):
        sys.exit("Lỗi: không thấy " + LANG)
    try:
        with open(LANG, encoding="utf-8-sig") as f:
            lines = f.read().split("\n")
    except UnicodeDecodeError:
        sys.exit("Lỗi: lang.txt phải lưu dạng UTF-8")

    result, loose, duplicated, last = {}, [], [], None
    for number, line in enumerate(lines, 1):
        line = line.rstrip("\r")
        if not line.strip() or line.strip().startswith("```"):
            continue
        match = ID_LINE.match(line)
        if match:
            last = int(match.group(1))
            if last in result:
                duplicated.append("[%d] (dòng %d)" % (last, number))
            result[last] = match.group(2)
        elif last is not None:  # dòng không có id: gộp vào đoạn trước
            result[last] = result[last].rstrip(JOIN) + JOIN + line
            loose.append("dòng %d: %s" % (number, line[:60]))
    if not result:
        sys.exit("Lỗi: lang.txt không có dòng nào dạng [số] ...")
    if duplicated:
        show("Id bị lặp", duplicated)
        sys.exit("Lỗi: sửa id lặp rồi chạy lại. Chưa ghi gì vào game.")
    return result, loose


def show(title, items, limit=20):
    if items:
        print("\n%s (%d):" % (title, len(items)))
        for item in items[:limit]:
            print("  " + item)
        if len(items) > limit:
            print("  ... còn %d" % (len(items) - limit))


def import_(folder):
    translations, loose = read_lang()
    original, _ = process(folder)
    total = len(original.texts)
    unknown = sorted(i for i in translations if not 1 <= i <= total)
    if unknown:
        sys.exit("Lỗi: lang.txt có id %d nhưng game chỉ có %d đoạn. Sai game hoặc "
                 "data đã thay đổi. Chưa ghi gì vào game." % (unknown[0], total))

    missing, codes = [], []
    for i, text in enumerate(original.texts, 1):
        new = translations.get(i)
        if new is None or not new.strip():
            missing.append("[%d] %s" % (i, flatten(text)[:60]))
        elif sorted(CODES.findall(text)) != sorted(CODES.findall(new)):
            codes.append("[%d] %s -> %s" % (i, CODES.findall(text), CODES.findall(new)))

    _, changed = process(folder, translations)
    # ghi ra file tạm hết rồi mới thay, tránh hỏng file giữa chừng
    for name, data in changed.items():
        with open(os.path.join(folder, name + ".tmp"), "w", encoding="utf-8", newline="\n") as f:
            f.write(dump(data))
    for name in changed:
        target = os.path.join(folder, name)
        os.replace(target + ".tmp", target)

    print("Đã nhập %d/%d đoạn, sửa %d file." % (total - len(missing), total, len(changed)))
    show("Dòng không có id, đã gộp vào đoạn trước", loose)
    show("Thiếu bản dịch, giữ nguyên text cũ", missing)
    show("Nên kiểm tra: mã điều khiển (%1, \\G, \\{ ...) khác bản gốc", codes)


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")
    if len(sys.argv) != 3 or sys.argv[2] not in ("-e", "-i"):
        sys.exit("Cách dùng:\n  tl.py [path] -e\n  tl.py [path] -i")
    folder = find_data_dir(sys.argv[1])
    export(folder) if sys.argv[2] == "-e" else import_(folder)


if __name__ == "__main__":
    main()