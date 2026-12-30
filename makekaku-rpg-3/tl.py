#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Tách / nhập text dịch cho game RPG Maker MV/MZ.

    python tl.py [path] -e    tách text ra lang.txt (nằm cạnh tl.py)
    python tl.py [path] -i    nhập lang.txt đã dịch vào game

[path] là thư mục game hoặc thư mục data.
"""
import json
import os
import re
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
LANG = os.path.join(HERE, "lang.txt")
BR = "⤦"
BACKUP_SUFFIX = "_goc"

ID_LINE = re.compile(r"^\s*[\[［]\s*(\d+)\s*[\]］] ?(.*)$")
CODES = re.compile(r"\\[A-Za-z]+(?:\[[^\]]*\])?|\\[{}\\$.|!><^]|%\d")

# Chỉ những trường người chơi nhìn thấy. Tên file ảnh/âm thanh, khoá plugin,
# tên switch/biến/event/animation... cố ý KHÔNG đụng tới.
DB_FIELDS = {
    "Actors": ("name", "nickname", "profile"),
    "Classes": ("name",),
    "Skills": ("name", "description", "message1", "message2"),
    "Items": ("name", "description"),
    "Weapons": ("name", "description"),
    "Armors": ("name", "description"),
    "Enemies": ("name",),
    "States": ("name", "message1", "message2", "message3", "message4"),
}


def die(msg):
    sys.exit("LỖI: " + msg)


def find_data_dir(path):
    path = os.path.abspath(path)
    for sub in ("", "data", os.path.join("www", "data")):
        d = os.path.normpath(os.path.join(path, sub))
        if os.path.isfile(os.path.join(d, "System.json")):
            return d
    die("không tìm thấy System.json trong: " + path)


def need_translation(text):
    """Có ít nhất một chữ cái (bỏ qua mã điều khiển như \\F[u], %1)."""
    return any(c.isalpha() for c in CODES.sub("", text))


class Collector:
    def __init__(self):
        self.entries = []   # text gốc, ID = vị trí + 1
        self.slots = []     # (chỉ số entry, hàm ghi bản dịch)
        self.seen = {}

    def add(self, text, setter, unique=False):
        if unique or text not in self.seen:
            index = len(self.entries)
            self.entries.append(text)
            if not unique:
                self.seen[text] = index
        else:
            index = self.seen[text]
        self.slots.append((index, setter))

    def field(self, obj, key):
        """Một chuỗi nằm ở obj[key] (dict hoặc list)."""
        if isinstance(obj, dict):
            value = obj.get(key)
        else:
            value = obj[key] if key < len(obj) else None
        if isinstance(value, str) and need_translation(value):
            self.add(value, lambda t, o=obj, k=key: o.__setitem__(k, t))


def command_list(col, cmds, pending):
    i = 0
    while i < len(cmds):
        cmd = cmds[i]
        code, p = cmd.get("code"), cmd.get("parameters", [])
        if code in (401, 405):  # thoại / chữ cuộn: gộp cả khối thành 1 ID
            j = i + 1
            while (j < len(cmds) and cmds[j].get("code") == code
                   and cmds[j].get("indent") == cmd.get("indent")):
                j += 1
            block = cmds[i:j]
            text = "\n".join(c["parameters"][0] for c in block)
            if need_translation(text):
                def setter(t, cmds=cmds, block=block):
                    # tìm lại theo đối tượng vì các khối trước có thể đổi số dòng
                    start = next(n for n, c in enumerate(cmds) if c is block[0])
                    cmds[start:start + len(block)] = [
                        dict(block[0], parameters=[line] + block[0]["parameters"][1:])
                        for line in t.split("\n")
                    ]
                col.add(text, lambda t, s=setter: pending.append((s, t)), unique=True)
            i = j
            continue
        if code == 101 and len(p) > 4:          # tên người nói
            col.field(p, 4)
        elif code == 102:                       # danh sách lựa chọn
            for n in range(len(p[0])):
                col.field(p[0], n)
        elif code == 402:                       # nhánh của lựa chọn
            col.field(p, 1)
        elif code in (320, 324, 325):           # đổi tên/biệt danh/hồ sơ
            col.field(p, 1)
        i += 1


def walk_events(col, node, pending):
    """Tìm mọi danh sách lệnh sự kiện (map, common event, troop)."""
    if isinstance(node, dict):
        for key, value in node.items():
            if key == "list" and isinstance(value, list) and value \
                    and isinstance(value[0], dict) and "code" in value[0]:
                command_list(col, value, pending)
            else:
                walk_events(col, value, pending)
    elif isinstance(node, list):
        for value in node:
            walk_events(col, value, pending)


def system(col, data):
    col.field(data, "gameTitle")
    col.field(data, "currencyUnit")
    for key in ("elements", "skillTypes", "weaponTypes", "armorTypes", "equipTypes"):
        for n in range(len(data.get(key, []))):
            col.field(data[key], n)
    terms = data.get("terms", {})
    for key in ("basic", "params", "commands"):
        for n in range(len(terms.get(key, []))):
            col.field(terms[key], n)
    messages = terms.get("messages", {})
    for key in messages:
        col.field(messages, key)


def scan(source_dir):
    col = Collector()
    files = {}      # tên file -> dữ liệu JSON
    used = set()    # file có text cần dịch
    pending = []    # thay khối thoại (thực hiện sau cùng)
    for name in sorted(os.listdir(source_dir)):
        stem, ext = os.path.splitext(name)
        is_map = re.fullmatch(r"Map\d+", stem)
        if ext.lower() != ".json" or not (
                is_map or stem in DB_FIELDS or stem in ("System", "CommonEvents", "Troops")):
            continue
        try:
            with open(os.path.join(source_dir, name), encoding="utf-8-sig") as f:
                data = json.load(f)
        except (ValueError, OSError) as e:
            die("không đọc được %s: %s" % (name, e))
        files[name] = data
        before = len(col.slots)
        if stem == "System":
            system(col, data)
        elif stem in DB_FIELDS:
            for item in data:
                if item:
                    for key in DB_FIELDS[stem]:
                        col.field(item, key)
        else:
            if is_map:
                col.field(data, "displayName")
            walk_events(col, data, pending)
        if len(col.slots) > before:
            used.add(name)
    return col, files, used, pending


def export(data_dir):
    backup = data_dir + BACKUP_SUFFIX
    source = backup if os.path.isdir(backup) else data_dir
    col = scan(source)[0]
    if not col.entries:
        die("không tìm thấy text nào cần dịch.")
    with open(LANG, "w", encoding="utf-8", newline="\n") as f:
        for n, text in enumerate(col.entries, 1):
            text = text.replace("\r\n", "\n").replace("\n", BR)
            f.write("[%d] %s\n" % (n, text))
    print("Đọc từ: " + source)
    print("Đã tách %d mục -> %s" % (len(col.entries), LANG))


def read_lang():
    if not os.path.isfile(LANG):
        die("không thấy " + LANG)
    try:
        with open(LANG, encoding="utf-8-sig") as f:
            lines = f.read().split("\n")
    except UnicodeDecodeError:
        die("lang.txt phải lưu dạng UTF-8.")
    result, current, merged, duplicated = {}, None, set(), set()
    for line in lines:
        line = line.rstrip("\r")
        if not line.strip() or line.strip().startswith("```"):
            continue
        match = ID_LINE.match(line)
        if match:
            current = int(match.group(1))
            if current in result:
                duplicated.add(current)
            result[current] = match.group(2)
        elif current is not None:       # dòng không có ID -> gộp vào dòng trước
            result[current] += BR + line
            merged.add(current)
    if duplicated:
        die("ID bị trùng: " + short(duplicated))
    return result, merged


def short(ids):
    ids = sorted(ids)
    return ", ".join("[%d]" % i for i in ids[:30]) + (
        " ... (tổng %d)" % len(ids) if len(ids) > 30 else "")


def import_(data_dir):
    translated, merged = read_lang()
    backup = data_dir + BACKUP_SUFFIX
    has_backup = os.path.isdir(backup)
    col, files, used, pending = scan(backup if has_backup else data_dir)

    expected = set(range(1, len(col.entries) + 1))
    missing = expected - set(translated)
    extra = set(translated) - expected
    empty = {i for i in expected & set(translated)
             if not translated[i].replace(BR, "").strip()}
    errors = []
    if missing:
        errors.append("thiếu " + short(missing))
    if extra:
        errors.append("thừa " + short(extra))
    if empty:
        errors.append("bị rỗng " + short(empty))
    if errors:
        die("lang.txt không khớp, CHƯA sửa file game nào.\n  " + "\n  ".join(errors))

    bad_codes = {
        n for n, original in enumerate(col.entries, 1)
        if sorted(CODES.findall(original)) != sorted(CODES.findall(translated[n]))
    }

    for index, setter in col.slots:
        setter(translated[index + 1].replace(BR, "\n"))
    for setter, text in pending:
        setter(text)

    if not has_backup:
        # sao chép vào thư mục tạm trước, để không bao giờ có bản gốc dở dang
        temp = backup + ".tmp"
        shutil.rmtree(temp, ignore_errors=True)
        shutil.copytree(data_dir, temp)
        os.rename(temp, backup)

    for name in sorted(used):
        path = os.path.join(data_dir, name)
        with open(path + ".tmp", "w", encoding="utf-8", newline="\n") as f:
            json.dump(files[name], f, ensure_ascii=False, separators=(",", ":"))
        os.replace(path + ".tmp", path)

    print("Đã nhập %d mục vào %d file trong %s" % (len(col.entries), len(used), data_dir))
    print("Bản gốc giữ ở: " + backup)
    if merged:
        print("Lưu ý: có dòng không ID đã được gộp ở " + short(merged))
    if bad_codes:
        print("CẢNH BÁO: mã điều khiển (\\F[..], \\{, %1...) khác bản gốc ở " + short(bad_codes))
        print("Sửa các mục đó trong lang.txt rồi chạy -i lại.")


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")
    args = sys.argv[1:]
    if len(args) != 2 or args[1] not in ("-e", "-i"):
        sys.exit("Cách dùng: tl.py [path] -e   hoặc   tl.py [path] -i")
    data_dir = find_data_dir(args[0])
    (export if args[1] == "-e" else import_)(data_dir)


if __name__ == "__main__":
    main()