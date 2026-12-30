#!/usr/bin/env python3
"""
tl.py [path] -e   tách chữ cần dịch ra lang.txt (nằm cạnh tl.py)
tl.py [path] -i   nhập lang.txt đã dịch trở lại game
[path]: thư mục game, hoặc thư mục data (RPG Maker MV/MZ)
"""
import json
import os
import re
import sys
from collections import Counter

LANG = os.path.join(os.path.dirname(os.path.abspath(__file__)), "lang.txt")
BR = "⤦"

# Các trường hiển thị trong game của database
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
SYSTEM_LISTS = ("elements", "skillTypes", "weaponTypes", "armorTypes", "equipTypes")
CODE_RE = re.compile(r"\\[A-Za-z]+\[\d+\]|\\[Gg{}$.|!><^\\]|%\d+")


def die(msg):
    sys.exit("LỖI: " + msg)


def find_data(path):
    for sub in ("", "data", os.path.join("www", "data")):
        d = os.path.join(path, sub)
        if os.path.isfile(os.path.join(d, "System.json")):
            return d
    die(f"không tìm thấy System.json trong: {path}")


class Game:
    """Đọc dữ liệu và liệt kê mọi 'ô chữ' theo thứ tự cố định.

    ID chỉ phụ thuộc vị trí ô, nên sau khi nhập bản dịch, ID vẫn giữ nguyên
    và có thể sửa lang.txt rồi nhập lại.
    """

    def __init__(self, folder):
        self.folder = folder
        self.files = {}
        self.names = []    # tên người nói, xếp đầu file để AI dịch thống nhất
        self.texts = []    # phần còn lại
        self.blocks = {}   # id(danh sách lệnh) -> (danh sách, {vị trí: (số lệnh, ô)})

        maps = sorted(f[:-5] for f in os.listdir(folder) if re.fullmatch(r"Map\d+\.json", f))

        for name, fields in DB_FIELDS.items():
            for obj in self.load(name) or []:
                if obj:
                    for key in fields:
                        self.add(name, obj, key)

        self.scan_system(self.load("System"))

        for ev in self.load("CommonEvents") or []:
            if ev:
                self.scan_list("CommonEvents", ev["list"])
        for troop in self.load("Troops") or []:
            if troop:
                for page in troop["pages"]:
                    self.scan_list("Troops", page["list"])
        for name in maps:
            data = self.load(name)
            self.add(name, data, "displayName")
            for ev in data["events"]:
                if ev:
                    for page in ev["pages"]:
                        self.scan_list(name, page["list"])

        self.slots = self.names + self.texts

    def load(self, name):
        path = os.path.join(self.folder, name + ".json")
        if not os.path.isfile(path):
            return None
        try:
            with open(path, encoding="utf-8-sig") as f:
                self.files[name] = json.load(f)
        except (ValueError, UnicodeError) as e:
            die(f"{name}.json bị hỏng: {e}")
        return self.files[name]

    def add(self, file, box, key, target=None):
        """Ghi nhận box[key] nếu có chữ. Trả về ô vừa tạo (hoặc None)."""
        try:
            value = box[key]
        except (KeyError, IndexError):
            return None
        if not isinstance(value, str) or not value.strip():
            return None
        slot = {"file": file, "box": box, "key": key,
                "text": value.replace("\r\n", "\n").replace("\r", "\n")}
        (self.texts if target is None else target).append(slot)
        return slot

    def scan_system(self, system):
        for key in ("gameTitle", "currencyUnit"):
            self.add("System", system, key)
        for key in SYSTEM_LISTS:
            for i in range(len(system.get(key, []))):
                self.add("System", system[key], i)
        terms = system.get("terms", {})
        for key in ("basic", "params", "commands"):
            for i in range(len(terms.get(key, []))):
                self.add("System", terms[key], i)
        for key in terms.get("messages", {}):
            self.add("System", terms["messages"], key)

    def scan_list(self, file, cmds):
        choices = {}  # indent -> danh sách lựa chọn của lệnh 102 gần nhất
        i = 0
        while i < len(cmds):
            cmd = cmds[i]
            code, p, indent = cmd["code"], cmd["parameters"], cmd.get("indent", 0)
            step = 1
            if code == 101:                       # tên người nói (MZ)
                self.add(file, p, 4, self.names)
            elif code in (401, 405):              # hội thoại / chữ cuộn
                while (i + step < len(cmds) and cmds[i + step]["code"] == code
                       and cmds[i + step].get("indent", 0) == indent):
                    step += 1
                joined = "\n".join(c["parameters"][0] for c in cmds[i:i + step])
                slot = self.add(file, [joined], 0)
                if slot:
                    _, found = self.blocks.setdefault(id(cmds), (cmds, {}))
                    found[i] = (step, slot)
            elif code == 102:                     # lựa chọn
                choices[indent] = p[0]
                for k in range(len(p[0])):
                    self.add(file, p[0], k)
            elif code == 402:                     # nhánh "When": chép theo lệnh 102
                src = choices.get(indent)
                if src is not None and 0 <= p[0] < len(src) and len(p) > 1:
                    self.texts.append({"copy": (p, 1, src, p[0])})
            elif code in (320, 324, 325):         # đổi tên / biệt danh / tiểu sử
                self.add(file, p, 1)
            i += step

    def take_copies(self):
        """Tách các ô chép (402) ra khỏi danh sách cần dịch."""
        self.copies = [s["copy"] for s in self.slots if "copy" in s]
        self.slots = [s for s in self.slots if "copy" not in s]
        return self

    def apply(self, translations):
        changed = set()
        for slot, new in zip(self.slots, translations):
            if new != slot["text"]:
                changed.add(slot["file"])
            slot["box"][slot["key"]] = new
        for box, key, src, idx in self.copies:
            box[key] = src[idx]

        # Dựng lại các khối hội thoại: mỗi dòng là một lệnh 401/405
        for cmds, found in self.blocks.values():
            out, i = [], 0
            while i < len(cmds):
                if i in found:
                    step, slot = found[i]
                    old = cmds[i:i + step]
                    for n, line in enumerate(slot["box"][0].split("\n")):
                        base = old[min(n, len(old) - 1)]
                        out.append({**base, "parameters": [line] + base["parameters"][1:]})
                    i += step
                else:
                    out.append(cmds[i])
                    i += 1
            cmds[:] = out
        return changed

    def save(self, names):
        tmps = []
        try:
            for name in sorted(names):
                path = os.path.join(self.folder, name + ".json")
                tmps.append((path + ".tmp", path))
                with open(path + ".tmp", "w", encoding="utf-8", newline="\n") as f:
                    json.dump(self.files[name], f, ensure_ascii=False, separators=(",", ":"))
            for tmp, path in tmps:
                os.replace(tmp, path)
        except OSError as e:
            die(f"không ghi được file (đang mở game/editor?): {e}")
        finally:
            for tmp, _ in tmps:
                if os.path.exists(tmp):
                    os.remove(tmp)


def extract(game):
    lines = []
    for n, slot in enumerate(game.slots, 1):
        if BR in slot["text"]:
            die(f"{slot['file']}.json có sẵn ký tự {BR}: {slot['text']!r}")
        lines.append(f"[{n}] " + slot["text"].replace("\n", BR))
    with open(LANG, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lines) + "\n")
    print(f"Đã tách {len(lines)} mục -> {LANG}")


def read_lang():
    if not os.path.isfile(LANG):
        die(f"chưa có {LANG}")
    try:
        with open(LANG, encoding="utf-8-sig") as f:
            raw = f.read()
    except UnicodeError:
        die("lang.txt phải lưu dạng UTF-8")
    entries, dups, orphans, merged = {}, [], [], []
    current = None
    for line in raw.replace("\r\n", "\n").replace("\r", "\n").split("\n"):
        if not line.strip() or line.strip().startswith("```"):
            continue
        m = re.match(r"\s*\[(\d+)\] ?(.*)$", line)
        if m:
            current = int(m.group(1))
            if current in entries:
                dups.append(current)
            entries[current] = m.group(2)
        elif current is None:
            orphans.append(line)
        else:                               # dòng không có ID: gộp vào mục trước
            entries[current] += BR + line
            merged.append(current)
    return entries, dups, orphans, merged


def short(ids):
    ids = sorted(set(ids))
    return ", ".join(f"[{i}]" for i in ids[:30]) + (" ..." if len(ids) > 30 else "")


def import_(game):
    entries, dups, orphans, merged = read_lang()
    total = len(game.slots)
    wanted = range(1, total + 1)

    texts = []
    for i in wanted:
        parts = entries.get(i, "").split(BR)
        texts.append("\n".join(s.strip(" ") for s in parts))

    errors = []
    missing = [i for i in wanted if i not in entries]
    extra = [i for i in entries if i not in wanted]
    empty = [i for i in wanted if i in entries and not texts[i - 1].strip()]
    if missing:
        errors.append(f"thiếu {len(set(missing))} ID: {short(missing)}")
    if extra:
        errors.append(f"ID lạ (game chỉ có {total} mục): {short(extra)}")
    if dups:
        errors.append(f"ID bị lặp: {short(dups)}")
    if empty:
        errors.append(f"ID bị bỏ trống: {short(empty)}")
    if errors:
        die("chưa sửa gì vào game.\n  " + "\n  ".join(errors))

    if orphans:
        print(f"Chú ý: bỏ qua {len(orphans)} dòng nằm trước ID đầu tiên.")
    if merged:
        print(f"Chú ý: có dòng không ID, đã gộp vào: {short(merged)}")

    def codes(s):
        return Counter(c.upper() for c in CODE_RE.findall(s))

    bad = [i for i, (slot, new) in enumerate(zip(game.slots, texts), 1)
           if codes(slot["text"]) != codes(new)]
    if bad:
        print(f"Chú ý: mã như \\C[1], \\V[1], %1 bị khác bản gốc ở: {short(bad)}")

    changed = game.apply(texts)
    game.save(changed)
    print(f"Đã nhập {total} mục, cập nhật {len(changed)} file.")


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")
    args = sys.argv[1:]
    if len(args) != 2 or args[1] not in ("-e", "-i"):
        sys.exit("Cách dùng:\n  tl.py [path] -e\n  tl.py [path] -i")
    game = Game(find_data(args[0])).take_copies()
    (extract if args[1] == "-e" else import_)(game)


if __name__ == "__main__":
    main()