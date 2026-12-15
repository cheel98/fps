"""Stylized courier and cosmetic props. Shares build.py's engine-space helpers."""

ink = "151c30"
slate = "303e58"
steel = "52647c"
trim = "95aac0"
amber = "ff9828"


def loft(rows, color, n=16):
    # Horizontal elliptical sections: height, center x/z, half width/depth.
    b = bmesh.new()
    loops = []
    for y, x, z, w, d in rows:
        loop = [
            b.verts.new(
                v((x + w * cos(i * 2 * pi / n), y, z + d * sin(i * 2 * pi / n)))
            )
            for i in range(n)
        ]
        if loops:
            prev = loops[-1]
            for i in range(n):
                b.faces.new((prev[i - 1], prev[i], loop[i], loop[i - 1]))
        loops.append(loop)
    for loop in (loops[0], loops[-1]):
        b.faces.new(loop)
    bmesh.ops.recalc_face_normals(b, faces=list(b.faces))
    return mesh(b, (0, 0, 0), color, smooth=True, name="Contour")


def tag(part):
    for o in bpy.context.scene.objects:
        if "part" not in o:
            o["part"] = part


def taper(a, b, r, end, color):
    u = v(b) - v(a)
    o = tube(
        tuple((x + y) / 2 for x, y in zip(a, b)), r, u.length, color, end=end, n=16
    )
    o.rotation_euler = u.to_track_quat("Z", "Y").to_euler()
    for face in o.data.polygons:
        face.use_smooth = len(face.vertices) == 4


start()
for s in (-1, 1):
    x = 0.185 * s
    z = 0.055 * s
    box((x, 0.029, z + 0.045), (0.149, 0.058, 0.263), ink, 0.022, (0, s * 0.13, 0))
    box((x, 0.079, z + 0.045), (0.142, 0.095, 0.252), slate, 0.041, (0, s * 0.13, 0))
    box(
        (x + 0.014 * s, 0.081, z + 0.126),
        (0.143, 0.074, 0.108),
        ink,
        0.032,
        (0, s * 0.13, 0),
    )
    loft(
        [
            (0.07, x, z, 0.074, 0.09),
            (0.18, x, z, 0.06, 0.064),
            (0.31, 0.17 * s, z, 0.082, 0.083),
            (0.355, 0.16 * s, z, 0.073, 0.076),
        ],
        ink,
    )
    for i in range(3):
        box(
            (x, 0.129 + i * 0.031, z + 0.071 - i * 0.006),
            (0.095, 0.013, 0.018),
            steel,
            0.005,
            (0, 0, 0.12 * (-1) ** i),
        )
    tube((0.17 * s, 0.31, z), 0.086, 0.038, slate)
    tube((0.17 * s, 0.328, z), 0.086, 0.009, sky)
    loft(
        [
            (0.319, 0.17 * s, z, 0.069, 0.074),
            (0.4, 0.163 * s, z + 0.023, 0.077, 0.078),
            (0.495, 0.151 * s, z + 0.035, 0.064, 0.071),
        ],
        slate,
    )
    ball((0.151 * s, 0.463, z + 0.035), (0.076, 0.084, 0.078), ink)
    box(
        (0.151 * s, 0.46, z + 0.098), (0.126, 0.157, 0.061), steel, 0.029, (-0.13, 0, 0)
    )
    box((0.151 * s, 0.464, z + 0.126), (0.09, 0.098, 0.022), slate, 0.01, (-0.13, 0, 0))
    tag("shin" + str(s))
    loft(
        [
            (0.435, 0.151 * s, z + 0.03, 0.061, 0.066),
            (0.53, 0.15 * s, z + 0.025, 0.079, 0.086),
            (0.66, 0.134 * s, z * 0.65, 0.101, 0.113),
            (0.78, 0.11 * s, 0, 0.113, 0.12),
            (0.863, 0.093 * s, 0, 0.097, 0.1),
        ],
        slate,
    )
    for h in (0.62, 0.733):
        tube(
            (0.13 * s, h, z * 0.55),
            0.114 if h > 0.7 else 0.105,
            0.034,
            ink if s == 1 else "ad733a",
        )
    box(
        (0.227 * s, 0.689, z * 0.5), (0.069, 0.169, 0.136), ink, 0.022, (0, 0, s * 0.11)
    )
    box((0.261 * s, 0.729, z * 0.5), (0.02, 0.061, 0.127), steel, 0.009)
    tag("foot" + str(s))
loft(
    [
        (0.741, 0, 0, 0.139, 0.083),
        (0.8, 0, 0, 0.201, 0.119),
        (0.866, 0, 0, 0.193, 0.117),
        (0.94, 0, 0, 0.155, 0.106),
        (1.03, 0, 0, 0.154, 0.11),
        (1.162, 0, 0, 0.207, 0.137),
        (1.25, 0, 0, 0.219, 0.117),
        (1.31, 0, 0, 0.105, 0.085),
    ],
    ink,
)
loft([(0.847, 0, 0, 0.202, 0.13), (0.908, 0, 0, 0.185, 0.124)], "101526")
box((0, 0.877, 0.128), (0.099, 0.063, 0.028), trim, 0.009)
box((0, 0.877, 0.146), (0.057, 0.034, 0.01), amber, 0.004)
for s in (-1, 1):
    box(
        (0.166 * s, 0.876, 0.073), (0.076, 0.103, 0.072), slate, 0.013, (0, s * 0.62, 0)
    )
    box(
        (0.158 * s, 1.194, 0.084),
        (0.056, 0.206, 0.054),
        blue,
        0.019,
        (0, s * 0.66, -s * 0.23),
    )
    box(
        (0.15 * s, 1.159, 0.115),
        (0.055, 0.027, 0.02),
        trim,
        0.006,
        (0, s * 0.66, -s * 0.23),
    )
box((0, 1.144, 0.113), (0.264, 0.193, 0.058), slate, 0.026)
for i in range(3):
    box((0, 1.08 + i * 0.042, 0.144), (0.214, 0.019, 0.013), ink, 0.005)
box((0, 1.166, -0.133), (0.282, 0.287, 0.109), slate, 0.044)
box((0, 1.159, -0.189), (0.22, 0.208, 0.033), blue, 0.016)
for s in (-1, 1):
    box(
        (s * 0.035, 1.16, -0.21), (0.028, 0.093, 0.012), white, 0.005, (0, 0, -s * 0.84)
    )
tube((0, 1.334, 0), 0.075, 0.164, ink)
loft(
    [
        (1.25, 0, 0.031, 0.107, 0.113),
        (1.3, 0, 0, 0.152, 0.123),
        (1.358, 0, 0, 0.126, 0.108),
    ],
    blue,
)
ring((0, 1.339, 0), 0.108, 0.019, sky, (0.1, 0, 0))
for s in (-1, 1):
    a = (0.213 * s, 1.236, 0)
    e = (0.302 * s, 1.008, 0.169 if s > 0 else 0.086)
    h = (0.139, 1.122, 0.473) if s > 0 else (-0.122, 1.077, 0.245)

    def mix(a, b, t):
        return tuple(x + (y - x) * t for x, y in zip(a, b))

    ball(a, (0.094, 0.097, 0.096), blue)
    taper(a, e, 0.088, 0.059, ink)
    taper(mix(a, e, 0.11), mix(a, e, 0.34), 0.096, 0.089, blue)
    taper(mix(a, e, 0.32), mix(a, e, 0.39), 0.092, 0.09, sky)
    taper(mix(a, e, 0.45), mix(a, e, 0.53), 0.083, 0.081, steel)
    ball(e, 0.068, ink)
    taper(e, h, 0.07, 0.043, slate)
    taper(mix(e, h, 0.36), mix(e, h, 0.75), 0.071, 0.056, ink)
    taper(mix(e, h, 0.7), mix(e, h, 0.78), 0.059, 0.058, blue)
    ball(h, (0.063, 0.061, 0.069), ink)
    for j in range(4):
        ball(
            (h[0] - 0.029 + j * 0.017, h[1] + 0.012, h[2] + 0.044 + j * 0.004),
            (0.012, 0.038, 0.015),
            steel,
            n=10,
        )
    ball((h[0] - 0.033 * s, h[1] + 0.041, h[2] - 0.009), (0.027, 0.029, 0.046), slate)
tag("body")
# Faceted respirator, mirrored wraparound visor, asymmetric swept gold fringe.
loft(
    [
        (1.359, 0, 0.045, 0.046, 0.062),
        (1.404, 0, 0.02, 0.087, 0.094),
        (1.493, 0, 0, 0.111, 0.113),
        (1.568, 0, -0.008, 0.1, 0.106),
        (1.604, 0, 0, 0.081, 0.08),
    ],
    ink,
    12,
)
loft(
    [
        (1.365, 0, 0.07, 0.041, 0.045),
        (1.415, 0, 0.056, 0.082, 0.081),
        (1.457, 0, 0.047, 0.095, 0.076),
    ],
    slate,
    10,
)
for s in (-1, 1):
    for j in range(3):
        box(
            (s * (0.025 + 0.012 * j), 1.407, 0.129 - j * 0.007),
            (0.006, 0.031, 0.009),
            ink,
            0.002,
            (0, 0.4 * s, -s * 0.27),
        )
    tube((s * 0.108, 1.469, 0), 0.057, 0.039, slate, (0, 0, pi / 2))
    tube((s * 0.129, 1.469, 0), 0.04, 0.012, blue, (0, 0, pi / 2))
    tube((s * 0.137, 1.469, 0), 0.024, 0.009, sky, (0, 0, pi / 2))
    box(
        (s * 0.049, 1.483, 0.097),
        (0.127, 0.067, 0.044),
        "0a1430",
        0.019,
        (0, s * 0.42, s * 0.14),
    )
    box(
        (s * 0.049, 1.484, 0.118),
        (0.104, 0.035, 0.011),
        sky,
        0.005,
        (0, s * 0.42, s * 0.14),
    )
    box(
        (s * 0.043, 1.49, 0.125),
        (0.074, 0.009, 0.005),
        ice,
        0.002,
        (0, s * 0.42, s * 0.14),
    )
ball((0, 1.557, -0.031), (0.131, 0.111, 0.122), "cb6524", n=24)
for i in range(8):
    x = (i - 3.5) * 0.03
    y = 1.603 - abs(x) * 0.38
    ball(
        (x, y, -0.025),
        (0.042, 0.076, 0.134),
        ["f29b27", "ffbc39", "ffce58"][i % 3],
        (-0.22, -0.24, -0.36),
        20,
    )
for i in range(5):
    x = 0.069 - i * 0.034
    ball(
        (x, 1.587 - i * 0.009, 0.081 - abs(x) * 0.27),
        (0.035, 0.092, 0.051),
        ["ffd96a", "ffbf38", "ffc94e", "fba226", "eb8523"][i],
        (0.35, 0.12, -0.79),
        20,
    )
tag("head")
save("agent")


# Closed decorative silhouettes only. Local forward is -Z.
def panel(points, width, color):
    b = bmesh.new()
    sides = []
    for x in (-width / 2, width / 2):
        sides.append([b.verts.new(v((x, y, -u))) for u, y in points])
        b.faces.new(sides[-1])
    a, d = sides
    for i in range(len(a)):
        b.faces.new((a[i - 1], a[i], d[i], d[i - 1]))
    bmesh.ops.recalc_face_normals(b, faces=list(b.faces))
    bmesh.ops.bevel(b, geom=list(b.edges), offset=0.004, segments=2, affect="EDGES")
    mesh(b, (0, 0, 0), color, name="Shell")


for name, paint, accent in [
    ("ak47", "bf5626", "ffab3c"),
    ("m416", "b29b72", "61ebff"),
    ("awm", "4c857b", "d3ff64"),
]:
    start()
    ak = name == "ak47"
    long = name == "awm"
    if long:
        panel(
            [
                (-0.145, 0.033),
                (-0.39, 0.026),
                (-0.415, -0.12),
                (-0.34, -0.13),
                (-0.31, -0.035),
                (-0.145, -0.025),
            ],
            0.085,
            paint,
        )
        panel(
            [(-0.34, -0.09), (-0.32, -0.145), (-0.146, -0.17), (-0.142, -0.137)],
            0.068,
            paint,
        )
        box((0, 0.031, 0.29), (0.094, 0.057, 0.155), slate, 0.018)
    else:
        panel(
            [
                (-0.145, 0.033),
                (-0.39, 0.022),
                (-0.415, -0.104),
                (-0.36, -0.104),
                (-0.226, -0.046),
                (-0.145, -0.036),
            ],
            0.072,
            paint if ak else slate,
        )
    box((0, -0.04, 0.404), (0.081, 0.144, 0.029), ink, 0.01, (-0.14, 0, 0))
    if not ak and not long:
        box((0, 0.021, 0.296), (0.085, 0.054, 0.173), paint, 0.014)
    panel(
        [(-0.128, -0.021), (-0.073, -0.032), (-0.112, -0.178), (-0.169, -0.16)],
        0.051,
        paint if long else ink,
    )
    if ak:
        panel(
            [
                (-0.007, -0.03),
                (0.074, -0.026),
                (0.102, -0.119),
                (0.167, -0.21),
                (0.094, -0.25),
                (0.025, -0.142),
            ],
            0.06,
            slate,
        )
        for i in range(3):
            for s in (-1, 1):
                line(
                    (s * 0.031, -0.076, -0.023 - i * 0.017),
                    (s * 0.031, -0.133, -0.045 - i * 0.017),
                    0.004,
                    ink,
                )
                line(
                    (s * 0.031, -0.133, -0.045 - i * 0.017),
                    (s * 0.031, -0.211, -0.101 - i * 0.017),
                    0.004,
                    ink,
                )
    else:
        box(
            (0, -0.095 if long else -0.131, -0.042),
            (0.067, 0.112 if long else 0.195, 0.091),
            ink,
            0.009,
            (0.12, 0, 0),
        )
        box(
            (0, -0.142 if long else -0.216, -0.052),
            (0.074, 0.024, 0.1),
            slate,
            0.006,
            (0.12, 0, 0),
        )
    box((0, 0, 0), (0.096, 0.113, 0.35), ink, 0.016)
    box((0, 0.022, 0.009), (0.102, 0.069, 0.31), slate if ak else paint, 0.011)
    tube((0, 0.018, -0.364), 0.021, 0.785 if long else 0.488, ink, front)
    if long:
        panel(
            [
                (0.075, -0.015),
                (0.34, -0.012),
                (0.356, -0.053),
                (0.293, -0.078),
                (0.075, -0.075),
            ],
            0.095,
            paint,
        )
        tube((0, 0.025, -0.007), 0.044, 0.32, ink, front)
        line((0.038, 0.028, 0.057), (0.095, 0.012, 0.072), 0.012, steel)
        line((0.095, 0.012, 0.072), (0.105, -0.043, 0.084), 0.012, steel)
        ball((0.105, -0.043, 0.084), 0.023, ink, n=12)
    else:
        box((0, 0.003, -0.26), (0.09, 0.093, 0.21 if ak else 0.281), paint, 0.019)
    if ak:
        tube((0, 0.045, -0.256), 0.024, 0.254, ink, front)
        box((0, 0.042, -0.23), (0.079, 0.05, 0.145), "e28034", 0.013)
        tube((0, 0.046, 0.021), 0.039, 0.262, slate, front)
    else:
        box(
            (0, 0.062, 0 if long else -0.125),
            (0.066, 0.019, 0.31 if long else 0.53),
            ink,
            0.004,
        )
        for j in range(12 if long else 22):
            box((0, 0.074, 0.125 - j * 0.024), (0.075, 0.009, 0.014), slate, 0.002)
    for s in (-1, 1):
        box((s * 0.051, 0.027, 0.034), (0.006, 0.029, 0.14), ink, 0.002)
        box((s * 0.055, 0.026, 0.001), (0.005, 0.01, 0.053), accent, 0.002)
        for i in range(3):
            box(
                (s * 0.053, 0.024, 0.137 - i * 0.012),
                (0.004, 0.036, 0.006),
                accent,
                0.001,
                (0.32, 0, 0),
            )
        for i in range(0 if long else 3 if ak else 8):
            box(
                (s * 0.045, 0.006, -0.19 - i * 0.024),
                (0.007, 0.031, 0.012),
                ink,
                0.003,
                (0.22, 0, 0),
            )
    end = 0.76 if long else 0.596
    tube(
        (0, 0.018, -end),
        0.036 if long else 0.029,
        0.136 if long else 0.075,
        slate,
        front,
    )
    tube((0, 0.018, -end + 0.021), 0.037 if long else 0.03, 0.01, accent, front)
    if long:
        for z in (-0.12, 0.076):
            box((0, 0.103, z), (0.054, 0.069, 0.045), slate, 0.008)
        for z, r, h, c in [
            (0, 0.041, 0.397, ink),
            (-0.18, 0.063, 0.124, slate),
            (0.158, 0.054, 0.098, slate),
            (0.212, 0.044, 0.015, "194573"),
            (0.195, 0.056, 0.01, accent),
            (-0.215, 0.065, 0.012, accent),
        ]:
            tube((0, 0.157, z), r, h, c, front, n=24)
        tube((0, 0.2, 0), 0.032, 0.058, slate)
    else:
        for s in (-1, 1):
            box((s * 0.033, 0.095, 0.069), (0.014, 0.062, 0.042), ink, 0.004)
        if not ak:
            box((0, 0.123, 0.069), (0.076, 0.016, 0.042), slate, 0.004)
        box((0, 0.067, -(0.481 if ak else 0.379)), (0.029, 0.105, 0.034), ink, 0.004)
        box((0, 0.113, -(0.481 if ak else 0.379)), (0.013, 0.018, 0.036), accent, 0.003)
    save(name)
