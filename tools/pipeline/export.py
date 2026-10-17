"""Write the .chmap file the app loads.

Layout (little-endian):
    bytes 0-3   magic "CHMP"
    bytes 4-7   uint32 header length N
    bytes 8..   N bytes of ASCII JSON header
    then each array, starting at an 8-byte-aligned offset from file start.
The header lists every array as {dtype, offset, length}. The reader lives in
ui/mapFile.ts.
"""

import json
from pathlib import Path

import numpy as np

DTYPES = {np.dtype("float32"): "f32", np.dtype("int32"): "i32", np.dtype("uint8"): "u8"}


def write_chmap(path: Path, header: dict, arrays: dict[str, np.ndarray]) -> None:
    def align(n: int) -> int:
        return (n + 7) // 8 * 8

    specs = {}
    blobs = []
    # Header length depends on offsets, which depend on header length; iterate.
    header_len = 0
    for _ in range(4):
        offset = align(8 + header_len)
        specs = {}
        for name, arr in arrays.items():
            arr = np.ascontiguousarray(arr)
            specs[name] = {"dtype": DTYPES[arr.dtype], "offset": offset, "length": int(arr.size)}
            offset = align(offset + arr.nbytes)
        text = json.dumps({**header, "version": 1, "arrays": specs}, ensure_ascii=True).encode("ascii")
        if len(text) == header_len:
            break
        header_len = len(text)
    blobs = [np.ascontiguousarray(a).astype(a.dtype.newbyteorder("<"), copy=False) for a in arrays.values()]

    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "wb") as f:
        f.write(b"CHMP")
        f.write(np.uint32(len(text)).astype("<u4").tobytes())
        f.write(text)
        for spec, blob in zip(specs.values(), blobs):
            f.write(b"\0" * (spec["offset"] - f.tell()))
            f.write(blob.tobytes())
