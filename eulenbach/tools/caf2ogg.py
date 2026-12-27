#!/usr/bin/env python3
"""Rewrap the Opus packets of an Apple CAF file (afconvert -f caff -d opus) into an Ogg Opus file (RFC 7845).

macOS afconvert encodes Opus but its Ogg writer fails, and browsers do not play CAF. Usage:
    python3 tools/caf2ogg.py in.caf out.opus
"""
import struct, sys

def crc_table():
    t = []
    for i in range(256):
        r = i << 24
        for _ in range(8):
            r = ((r << 1) ^ 0x04C11DB7) if r & 0x80000000 else (r << 1)
        t.append(r & 0xFFFFFFFF)
    return t
CRC = crc_table()

def ogg_crc(data):
    c = 0
    for b in data:
        c = ((c << 8) & 0xFFFFFFFF) ^ CRC[((c >> 24) & 0xFF) ^ b]
    return c

def read_caf(path):
    d = open(path, 'rb').read()
    assert d[:4] == b'caff', 'not a CAF file'
    pos, chunks = 8, {}
    while pos + 12 <= len(d):
        typ = d[pos:pos + 4]; size = struct.unpack('>q', d[pos + 4:pos + 12])[0]; pos += 12
        if size < 0: size = len(d) - pos  # data chunk of unknown size runs to the end
        chunks[typ] = d[pos:pos + size]; pos += size
    rate, fmt, flags, bpp, fpp, ch, bits = struct.unpack('>d4sIIIII', chunks[b'desc'][:32])
    assert fmt == b'opus', 'CAF does not hold Opus'
    pk = chunks[b'pakt']
    n, valid, prime, rem = struct.unpack('>qqii', pk[:24])
    p, sizes, frames = 24, [], []
    def vint():
        nonlocal p
        v = 0
        while True:
            b = pk[p]; p += 1; v = (v << 7) | (b & 0x7F)
            if not b & 0x80: return v
    for _ in range(n):
        sizes.append(bpp or vint())
        frames.append(fpp or vint())
    data = chunks[b'data'][4:]  # skip the edit count
    packets, off = [], 0
    for s in sizes:
        packets.append(data[off:off + s]); off += s
    return dict(rate=int(rate), ch=ch, packets=packets, frames=frames, prime=prime, valid=valid)

def write_ogg(c, path):
    serial, seq, out = 0x45554C42, 0, bytearray()  # 'EULB'
    def page(packets, granule, flags):
        nonlocal seq
        lace, body = [], b''
        for pkt in packets:
            n = len(pkt)
            while n >= 255: lace.append(255); n -= 255
            lace.append(n); body += pkt
        assert len(lace) <= 255
        hdr = struct.pack('<4sBBqIIIB', b'OggS', 0, flags, granule, serial, seq, 0, len(lace)) + bytes(lace)
        pg = bytearray(hdr + body); struct.pack_into('<I', pg, 22, ogg_crc(pg)); seq += 1
        return bytes(pg)
    pre = c['prime'] or 312
    head = b'OpusHead' + struct.pack('<BBHIhB', 1, c['ch'], pre, c['rate'], 0, 0)
    vendor = b'eulenbach-dm-helfer'
    tags = b'OpusTags' + struct.pack('<I', len(vendor)) + vendor + struct.pack('<I', 0)
    out += page([head], 0, 0x02)
    out += page([tags], 0, 0)
    # granule = samples decoded so far, counted from the first packet (it includes the pre-skip), so start at 0
    gran, cur, segs, end = 0, [], 0, pre + c['valid']
    pk = c['packets']
    for i, p in enumerate(pk):
        need = len(p) // 255 + 1
        if cur and (segs + need > 255 or sum(len(x) for x in cur) > 4000):
            out += page(cur, gran, 0); cur, segs = [], 0
        cur.append(p); segs += need; gran += c['frames'][i]
    out += page(cur, min(gran, end) if c['valid'] else gran, 0x04)
    open(path, 'wb').write(out)

if __name__ == '__main__':
    write_ogg(read_caf(sys.argv[1]), sys.argv[2])
