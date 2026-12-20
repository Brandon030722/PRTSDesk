"""Omit machine-specific AppleDouble entries, keep executable permissions and use UTF-8."""
from copy import copy
from pathlib import Path, PurePosixPath
import sys
from zipfile import ZipFile
src,dst=map(Path,sys.argv[1:])
assert src.exists() and not dst.exists()
with ZipFile(src) as old, ZipFile(dst,'x') as out:
    for entry in old.infolist():
        item=copy(entry)
        if not (item.flag_bits & 0x800):
            item.filename=item.filename.encode("cp437").decode("utf-8")
        path=PurePosixPath(item.filename)
        assert not path.is_absolute() and '..' not in path.parts
        assert path.parts[0] in {'博士值班室.app','__MACOSX'}
        if path.parts[0]=='__MACOSX':continue
        out.writestr(item,old.read(entry))
with ZipFile(dst) as z:
    assert z.testzip() is None
    assert all(not i.startswith('__MACOSX/') for i in z.namelist())
    assert z.getinfo("博士值班室.app/Contents/MacOS/PRTSDesk").external_attr>>16 & 0o111
    assert all(i.filename.isascii() or i.flag_bits & 0x800 for i in z.infolist())
    print("PASS UTF-8 names, CRC and executable metadata",len(z.infolist()))
