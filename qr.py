# Zero-dependency ISO-18004 QR Code SVG generator (Byte mode, ECC Level L, Versions 1..6)
# Sufficient for URLs up to 134 bytes (e.g., http://192.168.1.25:8788/join?pin=482910).

# Capacities (total_codewords, data_codewords, ec_codewords_per_block, num_blocks) for ECC L, V1..V6
_VERSIONS_L = {
    1: (26, 19, 7, 1),
    2: (44, 34, 10, 1),
    3: (70, 55, 15, 1),
    4: (100, 80, 20, 1),
    5: (134, 108, 26, 1),
    6: (172, 136, 18, 2),
}

_ALIGN_POS = {
    1: [],
    2: [6, 18],
    3: [6, 22],
    4: [6, 26],
    5: [6, 30],
    6: [6, 34],
}

# GF(256) with primitive polynomial 0x11D
_EXP = [0] * 512
_LOG = [0] * 256
_x = 1
for _i in range(255):
    _EXP[_i] = _x
    _LOG[_x] = _i
    _x <<= 1
    if _x & 0x100:
        _x ^= 0x11D
for _i in range(255, 512):
    _EXP[_i] = _EXP[_i - 255]


def _gf_mul(a: int, b: int) -> int:
    if a == 0 or b == 0:
        return 0
    return _EXP[_LOG[a] + _LOG[b]]


def _rs_gen_poly(degree: int) -> list[int]:
    poly = [1]
    for i in range(degree):
        # Multiply poly by (x - alpha^i) -> in GF(2^m), + and - are XOR
        nxt = [0] * (len(poly) + 1)
        root = _EXP[i]
        for j, c in enumerate(poly):
            nxt[j] ^= c
            nxt[j + 1] ^= _gf_mul(c, root)
        poly = nxt
    return poly


def _rs_remainder(data: list[int], ec_len: int) -> list[int]:
    gen = _rs_gen_poly(ec_len)
    res = list(data) + [0] * ec_len
    for i in range(len(data)):
        coef = res[i]
        if coef != 0:
            for j in range(1, len(gen)):
                res[i + j] ^= _gf_mul(gen[j], coef)
    return res[len(data):]


def _encode_data(payload: bytes) -> tuple[int, list[int]]:
    n = len(payload)
    ver = None
    for v in range(1, 7):
        _, data_cw, _, _ = _VERSIONS_L[v]
        # 4 bits mode + 8 bits len + 8*n bits payload + up to 4 bits terminator
        if 4 + 8 + 8 * n <= data_cw * 8:
            ver = v
            break
    if ver is None:
        raise ValueError("URL too long for QR v1-v6")

    _, data_cw, ec_per_blk, num_blks = _VERSIONS_L[ver]
    bits: list[int] = []

    def push_bits(val: int, width: int):
        for k in range(width - 1, -1, -1):
            bits.append((val >> k) & 1)

    push_bits(0b0100, 4)  # Byte mode
    push_bits(n, 8)
    for b in payload:
        push_bits(b, 8)

    cap_bits = data_cw * 8
    term = min(4, cap_bits - len(bits))
    push_bits(0, term)
    while len(bits) % 8 != 0:
        bits.append(0)

    cw = []
    for i in range(0, len(bits), 8):
        val = 0
        for b in bits[i:i + 8]:
            val = (val << 1) | b
        cw.append(val)

    pad_bytes = (0xEC, 0x11)
    pi = 0
    while len(cw) < data_cw:
        cw.append(pad_bytes[pi & 1])
        pi += 1

    # Split into blocks (equal size for v1..v6 ECC L)
    blk_size = data_cw // num_blks
    blocks = [cw[i * blk_size:(i + 1) * blk_size] for i in range(num_blks)]
    ec_blocks = [_rs_remainder(b, ec_per_blk) for b in blocks]

    interleaved = []
    for i in range(blk_size):
        for b in blocks:
            interleaved.append(b[i])
    for i in range(ec_per_blk):
        for eb in ec_blocks:
            interleaved.append(eb[i])

    return ver, interleaved


def _build_matrix(ver: int, codewords: list[int]) -> list[list[int]]:
    size = 17 + 4 * ver
    grid = [[-1] * size for _ in range(size)]
    func = [[False] * size for _ in range(size)]

    def set_fn(r: int, c: int, val: int):
        grid[r][c] = val
        func[r][c] = True

    def place_finder(r0: int, c0: int):
        for dr in range(-1, 8):
            for dc in range(-1, 8):
                r, c = r0 + dr, c0 + dc
                if not (0 <= r < size and 0 <= c < size):
                    continue
                if 0 <= dr <= 6 and 0 <= dc <= 6:
                    on = (dr in (0, 6) or dc in (0, 6) or (2 <= dr <= 4 and 2 <= dc <= 4))
                    set_fn(r, c, 1 if on else 0)
                else:
                    set_fn(r, c, 0)

    place_finder(0, 0)
    place_finder(0, size - 7)
    place_finder(size - 7, 0)

    # Alignment patterns
    pos = _ALIGN_POS[ver]
    for r0 in pos:
        for c0 in pos:
            if func[r0][c0]:
                continue
            for dr in range(-2, 3):
                for dc in range(-2, 3):
                    on = (abs(dr) == 2 or abs(dc) == 2 or (dr == 0 and dc == 0))
                    set_fn(r0 + dr, c0 + dc, 1 if on else 0)

    # Timing patterns
    for i in range(8, size - 8):
        val = 1 if (i % 2 == 0) else 0
        if not func[6][i]:
            set_fn(6, i, val)
        if not func[i][6]:
            set_fn(i, 6, val)

    # Dark module
    set_fn(4 * ver + 9, 8, 1)

    # Reserve format info strips
    for i in range(9):
        if not func[8][i]:
            set_fn(8, i, 0)
        if not func[i][8]:
            set_fn(i, 8, 0)
    for i in range(size - 8, size):
        set_fn(8, i, 0)
    for i in range(size - 7, size):
        set_fn(i, 8, 0)

    # Place data bits in zig-zag columns
    all_bits = []
    for cw in codewords:
        for k in range(7, -1, -1):
            all_bits.append((cw >> k) & 1)

    bit_idx = 0
    col = size - 1
    upward = True
    while col > 0:
        if col == 6:
            col -= 1
        rows = range(size - 1, -1, -1) if upward else range(size)
        for r in rows:
            for dc in (0, -1):
                c = col + dc
                if not func[r][c]:
                    grid[r][c] = all_bits[bit_idx] if bit_idx < len(all_bits) else 0
                    bit_idx += 1
        upward = not upward
        col -= 2

    # Choose best mask (0..7)
    def mask_cond(m: int, r: int, c: int) -> bool:
        if m == 0: return (r + c) % 2 == 0
        if m == 1: return r % 2 == 0
        if m == 2: return c % 3 == 0
        if m == 3: return (r + c) % 3 == 0
        if m == 4: return (r // 2 + c // 3) % 2 == 0
        if m == 5: return ((r * c) % 2 + (r * c) % 3) == 0
        if m == 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 == 0
        return (((r + c) % 2) + ((r * c) % 3)) % 2 == 0

    def apply_format(mat: list[list[int]], m: int):
        # ECC L = 01; 5-bit data = (0b01 << 3) | m
        data = (0b01 << 3) | m
        rem = data << 10
        for i in range(4, -1, -1):
            if rem & (1 << (i + 10)):
                rem ^= 0x537 << i
        fmt = ((data << 10) | rem) ^ 0x5412
        for i in range(15):
            bit = (fmt >> i) & 1
            # Around top-left
            if i < 6:
                mat[8][i] = bit
            elif i < 8:
                mat[8][i + 1] = bit
            elif i == 8:
                mat[7][8] = bit
            else:
                mat[14 - i][8] = bit
            # Other copies
            if i < 8:
                mat[size - 1 - i][8] = bit
            else:
                mat[8][size - 15 + i] = bit

    def penalty(mat: list[list[int]]) -> int:
        p = 0
        for line in mat:
            run = 1
            for i in range(1, size):
                if line[i] == line[i - 1]:
                    run += 1
                    if run == 5:
                        p += 3
                    elif run > 5:
                        p += 1
                else:
                    run = 1
        for c in range(size):
            run = 1
            for r in range(1, size):
                if mat[r][c] == mat[r - 1][c]:
                    run += 1
                    if run == 5:
                        p += 3
                    elif run > 5:
                        p += 1
                else:
                    run = 1
        for r in range(size - 1):
            for c in range(size - 1):
                if mat[r][c] == mat[r][c + 1] == mat[r + 1][c] == mat[r + 1][c + 1]:
                    p += 3
        dark = sum(sum(row) for row in mat)
        pct = (dark * 100) // (size * size)
        p += (abs(pct - 50) // 5) * 10
        return p

    best_mat = None
    best_pen = 10**9
    for m in range(8):
        cand = [row[:] for row in grid]
        for r in range(size):
            for c in range(size):
                if not func[r][c] and mask_cond(m, r, c):
                    cand[r][c] ^= 1
        apply_format(cand, m)
        pen = penalty(cand)
        if pen < best_pen:
            best_pen = pen
            best_mat = cand
    return best_mat


def make_qr_svg(text: str, module_px: int = 6, quiet: int = 3) -> str:
    ver, codewords = _encode_data(text.encode("utf-8"))
    mat = _build_matrix(ver, codewords)
    n = len(mat)
    total = (n + 2 * quiet) * module_px
    rects = []
    for r in range(n):
        for c in range(n):
            if mat[r][c]:
                x = (c + quiet) * module_px
                y = (r + quiet) * module_px
                rects.append(f'<rect x="{x}" y="{y}" width="{module_px}" height="{module_px}"/>')
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {total} {total}" '
        f'width="100%" height="100%" shape-rendering="crispEdges">'
        f'<rect width="{total}" height="{total}" fill="#ffffff"/>'
        f'<g fill="#060b1d">{"".join(rects)}</g></svg>'
    )
