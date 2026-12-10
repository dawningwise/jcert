#!/usr/bin/env python3
"""실기 단원 파일 형식 검사 + output 문제 코드 재실행.
사용: python3 tools/check_prac.py data/units/prac/*.json   (jcert 루트에서)
실기 단원의 형식을 보고, output(실행 결과) 문제의 코드를 gcc·javac·python3로 다시 실행해 정답과 비교한다.
"""
import json, re, subprocess, sys, tempfile, os
from pathlib import Path

LANGS = {"sql", "c", "java", "python", "text"}
errs = []


def err(m):
    errs.append(m)


def codes(c):
    return [] if c is None else c if isinstance(c, list) else [c]


def check_code(where, c):
    for x in codes(c):
        if not isinstance(x, dict) or x.get("lang") not in LANGS or not isinstance(x.get("src"), str) or not x["src"].strip():
            err(f"{where}: code는 {{lang, src}}")


def norm_out(s):
    lines = [re.sub(r"\s+", " ", l).strip() for l in s.replace("\r", "").split("\n")]
    return [l for l in lines if l]


def run(lang, src):
    with tempfile.TemporaryDirectory() as d:
        if lang == "c":
            p = Path(d, "a.c"); p.write_text(src)
            r = subprocess.run(["gcc", "-std=c11", "-Wall", "-o", str(Path(d, "a")), str(p)], capture_output=True, text=True)
            if r.returncode or r.stderr.strip():
                return None, "gcc: " + r.stderr.strip()[:400]
            r = subprocess.run([str(Path(d, "a"))], capture_output=True, text=True, timeout=10)
            return r.stdout, None
        if lang == "java":
            m = re.search(r"public\s+(?:final\s+)?class\s+(\w+)", src) or re.search(r"class\s+(\w+)[^{]*\{[^}]*static\s+void\s+main", src, re.S)
            name = m.group(1) if m else "Main"
            p = Path(d, name + ".java"); p.write_text(src)
            r = subprocess.run(["javac", "-encoding", "UTF-8", str(p)], capture_output=True, text=True)
            if r.returncode:
                return None, "javac: " + r.stderr.strip()[:400]
            # main이 있는 클래스 찾기: 컴파일된 클래스를 javap로 직접 본다(중첩 클래스가 main 앞에 있어도 맞게)
            main = name
            for c in sorted(Path(d).glob("*.class"), key=lambda c: (c.stem != name, "$" in c.stem, c.stem)):
                jp = subprocess.run(["javap", "-cp", d, c.stem], capture_output=True, text=True)
                if "public static void main(java.lang.String[])" in jp.stdout:
                    main = c.stem
                    break
            r = subprocess.run(["java", "-cp", d, main], capture_output=True, text=True, timeout=20)
            if r.returncode:
                return r.stdout, "java: " + r.stderr.strip()[:400]
            return r.stdout, None
        if lang == "python":
            r = subprocess.run([sys.executable, "-c", src], capture_output=True, text=True, timeout=10)
            if r.returncode:
                return r.stdout, "python: " + r.stderr.strip()[:400]
            return r.stdout, None
    return None, f"실행할 수 없는 언어 {lang}"


def check_answer_list(where, a):
    if not isinstance(a, list) or not a or not all(isinstance(x, str) and x.strip() for x in a):
        err(f"{where}: answer는 비어 있지 않은 문자열 배열")
        return False
    return True


def check_unit(path):
    p = Path(path)
    try:
        u = json.loads(p.read_text(encoding="utf-8"))
    except Exception as e:
        err(f"{path}: JSON 오류 {e}")
        return
    uid = u.get("id", "")
    if not re.match(r"^prac-[a-z0-9]+(-[a-z0-9]+)*$", uid):
        err(f"{path}: id는 prac-영문소문자-하이픈")
    if not u.get("summary"):
        err(f"{uid}: summary 없음")
    cards = u.get("cards", [])
    if not 3 <= len(cards) <= 8:
        err(f"{uid}: 카드 {len(cards)}개 (4~6개 권장)")
    for i, c in enumerate(cards):
        if not c.get("title"):
            err(f"{uid} 카드 {i}: title 없음")
        m = c.get("map")
        if not isinstance(m, dict) or not m.get("label") or not isinstance(m.get("leaves"), list):
            err(f"{uid} 카드 {i}: map{{label, leaves}} 필요")
        if "figure" in c:
            err(f"{uid} 카드 {i}: 실기 단원에는 figure를 쓰지 않음")
        check_code(f"{uid} 카드 {i}", c.get("code"))
        for k in ("body", "after", "formula"):
            if k in c and not (isinstance(c[k], list) and all(isinstance(x, str) for x in c[k])):
                err(f"{uid} 카드 {i}: {k}는 문자열 배열")
        if "table" in c:
            t = c["table"]
            if not (isinstance(t.get("head"), list) and isinstance(t.get("rows"), list) and all(len(r) == len(t["head"]) for r in t["rows"])):
                err(f"{uid} 카드 {i}: table head/rows 칸 수 불일치")
    qs = u.get("questions", [])
    ids = [q.get("id") for q in qs]
    if len(set(ids)) != len(ids):
        err(f"{uid}: 문제 id 중복")
    cnt = {"write": 0, "blanks": 0, "pool": 0, "self": 0, "output": 0}
    for q in qs:
        w = f"{uid}:{q.get('id')}"
        t = q.get("type")
        if not q.get("q"):
            err(f"{w}: 지문(q) 없음")
        if not q.get("explain"):
            err(f"{w}: 풀이(explain) 없음")
        check_code(w, q.get("code"))
        for tb in ([] if "table" not in q else q["table"] if isinstance(q["table"], list) else [q["table"]]):
            if not (isinstance(tb, dict) and isinstance(tb.get("head"), list) and all(len(r) == len(tb["head"]) for r in tb.get("rows", []))):
                err(f"{w}: table head/rows 칸 수 불일치 (표 여러 개는 배열, 이름은 caption)")
        if "figure" in q or "explainFigure" in q:
            err(f"{w}: figure 쓰지 않음")
        if t == "write":
            if "blanks" in q:
                cnt["blanks"] += 1
                b = q["blanks"]
                if "answer" in q:
                    err(f"{w}: blanks와 answer를 함께 쓰지 않음")
                if not isinstance(b, list) or not 2 <= len(b) <= 5:
                    err(f"{w}: blanks는 2~5개")
                else:
                    labels = [x.get("label") for x in b]
                    if not all(labels) or len(set(labels)) != len(labels):
                        err(f"{w}: blanks마다 서로 다른 label 필요")
                    for x in b:
                        check_answer_list(f"{w} 칸 {x.get('label')}", x.get("answer"))
                if q.get("output"):
                    err(f"{w}: output은 answer 하나짜리 문제에만")
            else:
                cnt["write"] += 1
                check_answer_list(w, q.get("answer"))
            if "pool" in q:
                cnt["pool"] += 1
                pl = q["pool"]
                if not isinstance(pl, list) or len(pl) < 4 or len(set(pl)) != len(pl):
                    err(f"{w}: pool은 서로 다른 보기 4개 이상")
                else:
                    golds = [x["answer"] for x in q.get("blanks", [])] or [q.get("answer") or []]
                    for g in golds:
                        if not any(a in pl for a in g):
                            err(f"{w}: 정답 {g[:1]}이 pool 글자와 똑같이 들어 있지 않음")
            if q.get("output"):
                cnt["output"] += 1
                cs = [x for x in codes(q.get("code")) if x.get("lang") in ("c", "java", "python")]
                if len(cs) != 1:
                    err(f"{w}: output 문제는 실행할 코드(c/java/python)가 하나")
                elif isinstance(q.get("answer"), list) and q["answer"]:
                    out, e = run(cs[0]["lang"], cs[0]["src"])
                    if e:
                        err(f"{w}: 실행 오류 {e}")
                    elif norm_out(out) != norm_out(q["answer"][0]):
                        err(f"{w}: 실행 결과가 answer[0]과 다름\n   실행: {out!r}\n   정답: {q['answer'][0]!r}")
        elif t == "self":
            cnt["self"] += 1
            a = q.get("answer")
            if isinstance(a, dict):
                check_code(w + " answer", a)
            elif not (isinstance(a, str) and a.strip()):
                err(f"{w}: self의 answer는 모범 답안 문자열 또는 {{lang, src}}")
            pts = q.get("points")
            if pts is not None and not (isinstance(pts, list) and all(isinstance(x, str) for x in pts)):
                err(f"{w}: points는 문자열 배열")
        else:
            err(f"{w}: 실기 문제 유형은 write 또는 self ({t})")
    print(f"{uid}: 카드 {len(cards)}, 문제 {len(qs)} (단답 {cnt['write']} 중 실행결과 {cnt['output']}, 여러 칸 {cnt['blanks']}, 보기 {cnt['pool']}, 직접 채점 {cnt['self']})")


for a in sys.argv[1:]:
    check_unit(a)
if errs:
    print("문제 발견:")
    for e in errs:
        print(" -", e)
    sys.exit(1)
print("OK")
