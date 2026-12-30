#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""تغيير كلمة مرور الموقع (تحديث الـ hash في js/gate.js).

الاستخدام:
    python3 tools/set-password.py "كلمة-المرور-الجديدة"
    python3 tools/set-password.py "كلمة-المرور-الجديدة" --print-only
"""
import hashlib
import pathlib
import re
import sys

SALT = "reem::v1::"
HERE = pathlib.Path(__file__).resolve().parent
GATE = HERE.parent / "js" / "gate.js"


def main() -> int:
    if len(sys.argv) < 2 or not sys.argv[1].strip():
        print('الاستخدام: python3 tools/set-password.py "كلمة-المرور-الجديدة" [--print-only]')
        return 1
    password = sys.argv[1]
    digest = hashlib.sha256((SALT + password).encode("utf-8")).hexdigest()
    print("SHA-256 (salt + password):")
    print(digest)
    if "--print-only" in sys.argv:
        return 0
    if not GATE.exists():
        print("مش لاقي js/gate.js جنب السكريبت")
        return 1
    src = GATE.read_text(encoding="utf-8")
    new_src, n = re.subn(
        r'(var PASSWORD_HASH = ")[0-9a-f]{64}(";)',
        r"\g<1>" + digest + r"\g<2>",
        src,
        count=1,
    )
    if n != 1:
        print("مش لاقي سطر PASSWORD_HASH في js/gate.js")
        return 1
    GATE.write_text(new_src, encoding="utf-8")
    print("تم تحديث js/gate.js بكلمة المرور الجديدة.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
