#!/usr/bin/env python3
"""Height grid for the 3D mountains of the Physical layer on the globe.

  python scripts/build_physical_heights.py p_low.tif data/physical-heights

p_low.tif lies on the branch physical-raw: mean ETOPO 2022 heights (without ice) in Web
Mercator. Writes NAME-WIDTH.bin.gz: equirectangular rows from the north pole, heights in
STEP metres, the sea floor is negative. Every value is stored as the difference from
left + up - upper left; low bytes of all values first, then the high bytes.
"""
import gzip, sys
import numpy as np, tifffile

STEP = 10
SEA = 5  # the sea floor is kept in steps of 50 m, which halves the file

def average(a, edges, axis):
    """Mean of the cells between fractional edges."""
    c = np.concatenate([np.zeros_like(a.take([0], axis)), np.cumsum(a, axis, dtype=np.float64)], axis)
    i = np.minimum(np.floor(edges).astype(int), a.shape[axis] - 1); t = edges - i
    shape = [1, 1]; shape[axis] = -1; t = t.reshape(shape)
    at = c.take(i, axis) * (1 - t) + c.take(i + 1, axis) * t
    width = np.diff(edges).reshape(shape)
    return np.diff(at, axis=axis) / width

e = tifffile.imread(sys.argv[1]).astype(np.float64); n = e.shape[0]
for width in (2048, 4096):
    height = width // 2
    lat = np.radians(np.linspace(90, -90, height + 1)); top = np.radians(85.0511)
    y = (1 - np.arcsinh(np.tan(np.clip(lat, -top, top))) / np.pi) / 2 * n
    # Rows beyond the edge of Mercator repeat its last row.
    first, last = np.searchsorted(-lat, -top), np.searchsorted(-lat, top) - 1
    y = np.clip(y, 0, n)
    rows = average(e, y[first:last + 1], 0)
    rows = np.concatenate([np.repeat(rows[:1], first, 0), rows, np.repeat(rows[-1:], height - last, 0)], 0)
    q = np.rint(average(rows, np.linspace(0, n, width + 1), 1) / STEP).astype(np.int32)
    assert q.shape == (height, width), q.shape
    q = np.where(q < 0, np.rint(q / SEA).astype(np.int32) * SEA, q)
    p = np.pad(q, ((1, 0), (1, 0))); d = (p[1:, 1:] - p[1:, :-1] - p[:-1, 1:] + p[:-1, :-1]).astype(np.int16).view(np.uint16)
    with open(f'{sys.argv[2]}-{width}.bin.gz', 'wb') as f:
        f.write(gzip.compress((d & 255).astype(np.uint8).tobytes() + (d >> 8).astype(np.uint8).tobytes(), 9, mtime=0))
    at = lambda la, lo: q[int((90 - la) / 180 * height), int((lo + 180) / 360 * width)] * STEP
    print(width, q.max() * STEP, 'Everest', at(27.99, 86.93), 'Mont Blanc', at(45.83, 6.86), 'Lhasa', at(29.65, 91.1), 'Prague', at(50.08, 14.43), 'Denver', at(39.74, -104.99), 'deepest', q.min() * STEP)
