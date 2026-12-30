#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
tl.py [path] -e   : tách toàn bộ text cần dịch ra lang.txt (cạnh file tl.py)
tl.py [path] -i   : nhập lang.txt (bản đã dịch) ngược lại vào file game

[path] = thư mục data (hoặc thư mục game chứa data / www/data).

Định dạng lang.txt: mỗi mục 1 dòng  [id]nội dung
  - Xuống dòng thật trong 1 mục được viết là  ⤦
  - Dòng không có [id] sẽ được gộp vào mục phía trước (nối bằng ⤦ = xuống dòng)
"""
import json
import os
import re
import sys
from pathlib import Path

SEP = '⤦'
HERE = Path(__file__).resolve().parent
LANG = HERE / 'lang.txt'

DB_FIELDS = {
    'Actors': ['name', 'nickname', 'profile'],
    'Classes': ['name'],
    'Skills': ['name', 'description', 'message1', 'message2'],
    'Items': ['name', 'description'],
    'Weapons': ['name', 'description'],
    'Armors': ['name', 'description'],
    'Enemies': ['name'],
    'States': ['name', 'message1', 'message2', 'message3', 'message4'],
}
# trường nhiều dòng (còn lại coi là 1 dòng)
MULTILINE_FIELDS = {'description', 'profile'}

NOTE_SG = re.compile(r'(<SG説明\d*:)(.*?)(>)', re.S)       # mô tả Sổ tay (plugin) trong note
NOTE_POP = re.compile(r'(<namePop:)([^\s>]+)')               # tên hiện trên đầu event
JS_LIT = re.compile(r"'((?:[^'\\\n]|\\.)*)'|\"((?:[^\"\\\n]|\\.)*)\"")
NON_ASCII = re.compile(r'[^\x00-\x7f]')
TAG = re.compile(r'^\s*\[(\d+)\](.*)$')


def die(msg):
    print(msg)
    sys.exit(1)


# ----------------------------------------------------------------- JSON I/O
def dumps(o):
    return json.dumps(o, ensure_ascii=False, separators=(',', ':'))


def serialize(orig_text, data):
    """Ghi JSON đúng bố cục của RPG Maker (mỗi phần tử 1 dòng)."""
    if orig_text.startswith('[\n') and isinstance(data, list):
        out = '[\n' + ',\n'.join(dumps(x) for x in data) + '\n]'
    elif orig_text.startswith('{\n') and isinstance(data, dict):
        # Map: các khóa thường chung 1 dòng, rồi "data", rồi "events" (mỗi event 1 dòng)
        kv = lambda k: dumps(k) + ':' + dumps(data[k])
        pre = [k for k in data if k not in ('data', 'events')]
        lines = []
        if pre:
            lines.append(','.join(kv(k) for k in pre))
        if 'data' in data:
            lines.append(kv('data'))
        body = ',\n'.join(lines)
        if 'events' in data:
            items = ',\n'.join(dumps(x) for x in data['events'])
            ev = '"events":[\n' + (items + '\n' if items else '') + ']'
            body = body + ',\n' + ev if body else ev
        out = '{\n' + body + '\n}'
    else:
        out = dumps(data)
    if orig_text.endswith('\n'):
        out += '\n'
    return out


def find_data_dir(p):
    p = Path(p)
    if p.is_file():
        p = p.parent
    for c in (p, p / 'data', p / 'www' / 'data'):
        if (c / 'System.json').is_file():
            return c
    die('Không tìm thấy System.json trong: %s' % p)


def list_files(d):
    names = ['System'] + list(DB_FIELDS) + ['Troops', 'CommonEvents']
    files = [n + '.json' for n in names if (d / (n + '.json')).is_file()]
    maps = []
    for f in d.iterdir():
        m = re.fullmatch(r'Map(\d+)\.json', f.name)
        if m:
            maps.append((int(m.group(1)), f.name))
    files += [n for _, n in sorted(maps)]
    return files


# ----------------------------------------------------------------- Walker
class Walker:
    """Duyệt dữ liệu theo thứ tự cố định. Mỗi đoạn text cần dịch đi qua
    self.fn(text, multi) -> text mới. Khi tách thì fn chỉ ghi lại và trả nguyên văn."""

    def __init__(self, fn):
        self.fn = fn

    def one(self, s):
        return self.fn(s, False)

    def multi(self, s):
        return self.fn(s, True)

    @staticmethod
    def ok(s):
        return isinstance(s, str) and s.strip() != ''

    # ---- file theo loại
    def file(self, name, data):
        base = name[:-5]
        if base == 'System':
            self.system(data)
        elif base in DB_FIELDS:
            self.database(base, data)
        elif base == 'Troops':
            for t in data:
                if t:
                    for pg in t.get('pages', []):
                        self.cmds(pg['list'])
        elif base == 'CommonEvents':
            for e in data:
                if e:
                    self.cmds(e['list'])
        elif re.fullmatch(r'Map\d+', base):
            self.map(data)

    # ---- System.json
    def system(self, d):
        for k in ('gameTitle', 'currencyUnit'):
            if self.ok(d.get(k)):
                d[k] = self.one(d[k])
        for k in ('elements', 'skillTypes', 'weaponTypes', 'armorTypes', 'equipTypes'):
            self.str_list(d.get(k))
        t = d.get('terms') or {}
        for k in ('basic', 'commands', 'params'):
            self.str_list(t.get(k))
        msgs = t.get('messages') or {}
        for k in list(msgs):
            if self.ok(msgs[k]):
                msgs[k] = self.one(msgs[k])

    def str_list(self, lst):
        if isinstance(lst, list):
            for i, s in enumerate(lst):
                if self.ok(s):
                    lst[i] = self.one(s)

    # ---- Actors, Items, Skills...
    def database(self, base, data):
        for it in data:
            if not it:
                continue
            for f in DB_FIELDS[base]:
                if self.ok(it.get(f)):
                    it[f] = self.multi(it[f]) if f in MULTILINE_FIELDS else self.one(it[f])
            note = it.get('note')
            if isinstance(note, str) and '<SG説明' in note:
                it['note'] = NOTE_SG.sub(self._sg, note)

    def _sg(self, m):
        if not self.ok(m.group(2)):
            return m.group(0)
        new = self.multi(m.group(2)).replace('>', '＞')
        return m.group(1) + new + m.group(3)

    # ---- Map
    def map(self, d):
        if self.ok(d.get('displayName')):
            d['displayName'] = self.one(d['displayName'])
        for e in d.get('events') or []:
            if not e:
                continue
            note = e.get('note')
            if isinstance(note, str) and '<namePop:' in note:
                e['note'] = NOTE_POP.sub(self._pop, note)
            for pg in e.get('pages', []):
                self.cmds(pg['list'])

    def _pop(self, m):
        new = self.one(m.group(2))
        new = re.sub(r'\s+', '\u00a0', new).replace('>', '＞')   # không để tách tham số của plugin
        return m.group(1) + new

    # ---- Event commands
    def cmds(self, lst):
        out = []
        choices = {}          # indent -> danh sách lựa chọn của lệnh 102 gần nhất
        i, n = 0, len(lst)
        while i < n:
            c = lst[i]
            code, p = c['code'], c['parameters']

            if code in (401, 405):                      # thoại / chữ chạy: gộp các dòng liền nhau
                j = i
                while (j < n and lst[j]['code'] == code and lst[j]['indent'] == c['indent']
                       and lst[j]['parameters'] and isinstance(lst[j]['parameters'][0], str)):
                    j += 1
                if j == i:
                    out.append(c)
                    i += 1
                    continue
                group = lst[i:j]
                lines = [g['parameters'][0] for g in group]
                orig = '\n'.join(lines)
                if orig.strip() == '':
                    out.extend(group)
                else:
                    new = self.multi(orig)
                    if new == orig:
                        out.extend(group)
                    else:
                        for k, line in enumerate(new.split('\n')):
                            if k < len(group):
                                group[k]['parameters'][0] = line
                                out.append(group[k])
                            else:
                                out.append({'code': code, 'indent': c['indent'], 'parameters': [line]})
                i = j
                continue

            if code == 101 and len(p) > 4 and self.ok(p[4]):        # tên người nói (MZ)
                p[4] = self.one(p[4])
            elif code == 102 and p and isinstance(p[0], list):      # lựa chọn
                self.str_list(p[0])
                choices[c['indent']] = p[0]
            elif code == 402:                                       # nhánh lựa chọn: đồng bộ theo 102
                ch = choices.get(c['indent'])
                if ch is not None and isinstance(p[0], int) and 0 <= p[0] < len(ch):
                    p[1] = ch[p[0]]
                elif len(p) > 1 and self.ok(p[1]):
                    p[1] = self.one(p[1])
            elif code == 122 and len(p) > 4 and p[3] == 4 and isinstance(p[4], str):
                p[4] = JS_LIT.sub(self._lit, p[4])                  # biến = 'chuỗi thoại'
            elif code in (320, 324) and len(p) > 1 and self.ok(p[1]):
                p[1] = self.one(p[1])
            elif code == 325 and len(p) > 1 and self.ok(p[1]):
                p[1] = self.multi(p[1])
            out.append(c)
            i += 1
        lst[:] = out

    def _lit(self, m):
        q = "'" if m.group(1) is not None else '"'
        inner = m.group(1) if m.group(1) is not None else m.group(2)
        if not NON_ASCII.search(inner):
            return m.group(0)
        new = self.one(inner)
        res, bs = [], 0                    # escape dấu nháy chưa được escape
        for ch in new:
            if ch == '\\':
                bs += 1
            else:
                if ch == q and bs % 2 == 0:
                    res.append('\\')
                bs = 0
            res.append(ch)
        if bs % 2 == 1:
            res.append('\\')
        return q + ''.join(res) + q


# ----------------------------------------------------------------- Export
def check_text(s):
    if SEP in s:
        die('Text gốc đã chứa ký tự %s, không thể dùng làm dấu nối: %r' % (SEP, s[:60]))
    if '\r' in s:
        die('Text gốc chứa ký tự \\r, không xử lý được: %r' % s[:60])


def load_all(d):
    files = {}
    for name in list_files(d):
        text = (d / name).read_text(encoding='utf-8-sig')
        files[name] = (text, json.loads(text), json.loads(text))   # text, data(sẽ sửa), bản gốc
    return files


def collect(files):
    items = []

    def rec(s, multi):
        check_text(s)
        items.append(s)
        return s

    w = Walker(rec)
    for name, (_, data, _) in files.items():
        w.file(name, data)
    return items


def do_export(d):
    files = load_all(d)
    items = collect(files)
    lines = ['[%d]%s' % (i, s.replace('\n', SEP)) for i, s in enumerate(items, 1)]
    LANG.write_text('\n'.join(lines) + '\n', encoding='utf-8', newline='\n')
    print('Đã tách %d mục từ %d file -> %s' % (len(items), len(files), LANG))


# ----------------------------------------------------------------- Import
def read_lang():
    if not LANG.is_file():
        die('Không thấy file %s' % LANG)
    txt = LANG.read_text(encoding='utf-8-sig').replace('\r\n', '\n').replace('\r', '\n')
    entries, dups, stray = {}, [], []
    last = None
    for ln, line in enumerate(txt.split('\n'), 1):
        m = TAG.match(line)
        if m:
            k = int(m.group(1))
            if k in entries:
                dups.append(k)
            entries[k] = m.group(2)
            last = k
        elif line.strip() == '':
            continue
        elif last is None:
            stray.append(ln)
        else:
            entries[last] += SEP + line          # dòng không có id -> gộp vào dòng trước
    return entries, dups, stray


def adjust(orig, new, multi):
    """Dọn khoảng trắng/xuống dòng thừa ở hai đầu do AI thêm vào."""
    if not orig.startswith('\n'):
        new = new.lstrip('\n')
    if not orig.endswith('\n'):
        new = new.rstrip('\n')
    if orig[:1] not in (' ', '\t'):
        new = new.lstrip(' \t')
    if orig[-1:] not in (' ', '\t'):
        new = new.rstrip(' \t')
    if not multi:
        new = new.replace('\n', ' ')
    return new


def show_ids(label, ids):
    ids = sorted(ids)
    s = ', '.join(map(str, ids[:40])) + (' ... (+%d)' % (len(ids) - 40) if len(ids) > 40 else '')
    print('  %s (%d): %s' % (label, len(ids), s))


def do_import(d):
    files = load_all(d)
    origs = collect(files)
    n = len(origs)
    entries, dups, stray = read_lang()

    missing = set(range(1, n + 1)) - set(entries)
    extra = set(entries) - set(range(1, n + 1))
    if missing or extra or dups or stray:
        print('lang.txt không khớp với game (cần đúng %d mục [1]..[%d]). KHÔNG ghi gì cả.' % (n, n))
        if missing:
            show_ids('Thiếu id', missing)
        if extra:
            show_ids('Id thừa', extra)
        if dups:
            show_ids('Id bị trùng', set(dups))
        if stray:
            print('  Dòng không có id nằm trước mục đầu tiên: dòng %s' % ', '.join(map(str, stray[:20])))
        sys.exit(1)

    pos = [0]
    empty = []

    def put(s, multi):
        pos[0] += 1
        k = pos[0]
        t = entries[k].replace(SEP, '\n')
        t = adjust(s, t, multi)
        if t.strip() == '':
            empty.append(k)
            return s                         # bản dịch rỗng -> giữ nguyên bản gốc
        return t

    w = Walker(put)
    for name, (_, data, _) in files.items():
        w.file(name, data)
    assert pos[0] == n

    changed = []
    for name, (text, data, orig_data) in files.items():
        if data != orig_data:
            changed.append(name)
    for name in changed:
        text, data, _ = files[name]
        out = serialize(text, data)
        json.loads(out)                      # chắc chắn JSON hợp lệ trước khi ghi
        tmp = d / (name + '.tmp')
        tmp.write_text(out, encoding='utf-8', newline='')
        os.replace(tmp, d / name)

    print('Đã nhập %d mục, cập nhật %d file.' % (n, len(changed)))
    if empty:
        show_ids('Mục dịch rỗng, đã giữ nguyên bản gốc', empty)


# ----------------------------------------------------------------- main
def main():
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass
    args = sys.argv[1:]
    flags = [a for a in args if a in ('-e', '-i')]
    paths = [a for a in args if a not in ('-e', '-i')]
    if len(flags) != 1 or len(paths) != 1:
        die('Dùng:  tl.py [path] -e   (tách ra lang.txt)\n       tl.py [path] -i   (nhập lang.txt vào game)')
    d = find_data_dir(paths[0])
    if flags[0] == '-e':
        do_export(d)
    else:
        do_import(d)


if __name__ == '__main__':
    main()