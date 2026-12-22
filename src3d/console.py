"""Builds the Automixa console: prototype parts + static chassis -> console.glb, plus baked AO for plate and bridge.
run: PH=<poly haven dir> OUT=<out dir> src3d/run.sh src3d/console.py log"""
import bpy, bmesh, math, os, sys
from math import pi, sin, cos, radians
from mathutils import Vector, Matrix
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from layout import L
PH, OUT = os.environ["PH"], os.environ["OUT"]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; col = sc.collection
mats = {}
def mat(n, c=(.05, .05, .055), r=.5, m=0.0):
    if n in mats: return mats[n]
    M = bpy.data.materials.new(n); M.use_nodes = True
    b = next(x for x in M.node_tree.nodes if x.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*c, 1); b.inputs["Roughness"].default_value = r; b.inputs["Metallic"].default_value = m
    mats[n] = M; return M
def texmat(n, d):
    M = mat(n); nt = M.node_tree; b = next(x for x in nt.nodes if x.type == "BSDF_PRINCIPLED")
    def img(f, data):
        t = nt.nodes.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(f"{PH}/{d}/{f}.jpg")
        if data: t.image.colorspace_settings.name = "Non-Color"
        t.image.scale(1024, 1024); return t
    nt.links.new(img("Diffuse", 0).outputs[0], b.inputs["Base Color"]); nt.links.new(img("Rough", 1).outputs[0], b.inputs["Roughness"])
    nm = nt.nodes.new("ShaderNodeNormalMap"); nt.links.new(img("nor_gl", 1).outputs[0], nm.inputs[1]); nt.links.new(nm.outputs[0], b.inputs["Normal"])
texmat("wood", "american_walnut_veneer"); texmat("leather", "fabric_leather_02")
def obj(name, bm, ms, bevel=0, seg=3, angle=35):
    me = bpy.data.meshes.new(name); bm.normal_update(); bm.to_mesh(me); bm.free()
    for m in ms: me.materials.append(mat(m))
    o = bpy.data.objects.new(name, me); col.objects.link(o)
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    if bevel:
        b = o.modifiers.new("b", "BEVEL"); b.width = bevel; b.segments = seg; b.limit_method = "ANGLE"; b.angle_limit = radians(angle); b.harden_normals = False
    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.shade_smooth_by_angle(angle=radians(40)); bpy.ops.object.convert(target="MESH"); o.select_set(False); return o
def prism(bm, pts, z0, z1, mi=0, top=None):
    a = [bm.verts.new((x, y, z0)) for x, y in pts]; b = [bm.verts.new((x, y, z1)) for x, y in pts]; n = len(pts)
    fs = [bm.faces.new(a[::-1]), bm.faces.new(b)] + [bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i])) for i in range(n)]
    for f in fs: f.material_index = mi
    if top is not None: fs[1].material_index = top
    return fs
def rr(w, h, r, k=6, cx=0, cy=0):
    return [(cx + sx * (w / 2 - r) + r * cos(a0 + pi / 2 * i / k), cy + sy * (h / 2 - r) + r * sin(a0 + pi / 2 * i / k)) for sx, sy, a0 in ((1, 1, 0), (-1, 1, pi / 2), (-1, -1, pi), (1, -1, 1.5 * pi)) for i in range(k + 1)]
def circ(r, n=48, fl=0, nf=0): return [((r + fl * (1 if cos(nf * 2 * pi * i / n) > 0 else -1)) * cos(2 * pi * i / n), (r + fl * (1 if cos(nf * 2 * pi * i / n) > 0 else -1)) * sin(2 * pi * i / n)) for i in range(n)]
def lathe(bm, prof, n=48, mi=0, flute=None):
    """prof: (r,z,mat[,fluted])"""
    rings = []
    for p in prof:
        fl = flute if len(p) > 3 else None
        rings.append([bm.verts.new(((p[0] - (fl[0] * (.5 + .5 * cos(fl[1] * 2 * pi * i / n)) if fl else 0)) * cos(2 * pi * i / n), (p[0] - (fl[0] * (.5 + .5 * cos(fl[1] * 2 * pi * i / n)) if fl else 0)) * sin(2 * pi * i / n), p[1])) for i in range(n)])
    for a, b, p in zip(rings, rings[1:], prof[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i])).material_index = p[2]
    bm.faces.new(rings[-1]).material_index = prof[-1][2]; return rings
def boxm(bm, x0, x1, y0, y1, z0, z1, mi=0): return prism(bm, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], z0, z1, mi)
P = {}
# ---- knob: fluted rubber skirt, spun metal cap, painted pointer
bm = bmesh.new(); lathe(bm, [(.215, 0, 0), (.215, .035, 0), (.185, .05, 0), (.18, .07, 0, 1), (.165, .27, 0, 1), (.15, .29, 0), (.135, .292, 1), (.13, .305, 1), (.118, .298, 1)], 72, flute=(.014, 18))
boxm(bm, -.011, .011, .06, .152, .293, .312, 2); P["knob"] = obj("knob", bm, ["rubber", "cap", "paint"])
# ---- volume knob
bm = bmesh.new(); lathe(bm, [(.98, 0, 0), (.98, .06, 0), (.93, .1, 0), (.9, .13, 1, 1), (.86, .56, 1, 1), (.83, .62, 1), (.78, .64, 1), (.75, .625, 1), (.2, .6, 1), (.001, .598, 1)], 216, flute=(.022, 54))
prism(bm, rr(.05, .34, .024, 4, 0, .54), .6, .645, 2); P["volume"] = obj("volume", bm, ["rubber", "alu", "paint"])
# ---- fader cap: waisted body with grip ridges
bm = bmesh.new(); prof = [(-.36, 0), (-.36, .1), (-.33, .2), (-.28, .235), (-.24, .2), (-.2, .215), (-.16, .175), (-.12, .19), (-.08, .155), (-.03, .165), (.03, .165), (.08, .155), (.12, .19), (.16, .175), (.2, .215), (.24, .2), (.28, .235), (.33, .2), (.36, .1), (.36, 0)]
a = [bm.verts.new((-.19, y, z)) for y, z in prof]; b = [bm.verts.new((.19, y, z)) for y, z in prof]; n = len(prof)
bm.faces.new(a[::-1]); bm.faces.new(b)
for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, .1))
boxm(bm, -.192, .192, -.016, .016, .2, .2685, 1); boxm(bm, -.03, .03, -.08, .08, -.05, .12, 2); P["fader"] = obj("fader", bm, ["capbody", "paint", "metal"], .012, 2)
# ---- fader slot
def ringm(bm, outer, inner, z0, z1, mi):
    n = len(outer); q = [[bm.verts.new((x, y, z)) for x, y in p] for p, z in ((outer, z0), (outer, z1), (inner, z1), (inner, z0 - .05))]
    for a, b in zip(q, q[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i])).material_index = mi
bm = bmesh.new(); sl = L["channels"]["y1"] - L["channels"]["y0"] + .75
ringm(bm, rr(.19, sl, .09), rr(.09, sl - .1, .044), 0, .022, 0); bm.faces.new([bm.verts.new((x, y, .003)) for x, y in rr(.1, sl - .09, .045)]).material_index = 1; P["slot"] = obj("slot", bm, ["metal", "void"])
# ---- illuminated pad and small button
for nm, w, h in (("pad", .5, .2), ("button", .27, .13)):
    bm = bmesh.new(); prism(bm, rr(w + .05, w + .05, .07), 0, .035, 0); prism(bm, rr(w, w, .06), .02, h, 1); P[nm] = obj(nm, bm, ["rubber", "glow"], .022, 3)
# ---- led
bm = bmesh.new(); prism(bm, rr(.13, .11, .02, 3), 0, .03, 0); P["led"] = obj("led", bm, ["glow"], .008, 2)
bm = bmesh.new(); lathe(bm, [(.06, 0, 0), (.06, .02, 0), (.045, .03, 0), (.043, .031, 1), (.035, .06, 1), (.015, .075, 1)], 20); P["lamp"] = obj("lamp", bm, ["metal", "glow"])
# ---- jack: hex nut + barrel + hole
bm = bmesh.new(); prism(bm, [(.17 * cos(i * pi / 3), .17 * sin(i * pi / 3)) for i in range(6)], 0, .05, 0)
rs = lathe(bm, [(.115, .04, 0), (.115, .1, 0), (.105, .11, 0), (.075, .11, 0), (.07, .02, 1), (.001, .02, 1)], 28); P["jack"] = obj("jack", bm, ["metal", "void"], .006, 2)
bm = bmesh.new(); lathe(bm, [(.06, 0, 1), (.06, .16, 1), (.1, .17, 0), (.105, .5, 0), (.09, .56, 0), (.055, .6, 0), (.045, .78, 0)], 24); P["plug"] = obj("plug", bm, ["plugbody", "metal"])
# ---- VU meter
bm = bmesh.new(); ringm(bm, rr(1.62, 1.26, .1), rr(1.44, 1.08, .06), 0, .13, 0); P["vu"] = obj("vu", bm, ["bezel"], .02, 2)
def uvplane(name, w, h, z, m):
    bm = bmesh.new(); uv = bm.loops.layers.uv.new("UVMap"); f = bm.faces.new([bm.verts.new((x, y, z)) for x, y in ((-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2))])
    for l in f.loops: l[uv].uv = (l.vert.co.x / w + .5, l.vert.co.y / h + .5)
    P[name] = obj(name, bm, [m])
uvplane("vuface", 1.46, 1.095, .012, "vuface")
bm = bmesh.new(); boxm(bm, -.008, .008, 0, .8, 0, .01, 0); P["needle"] = obj("needle", bm, ["needle"])
# ---- phone
bm = bmesh.new(); prism(bm, rr(1.62, 3.36, .24, 10), 0, .17, 0); P["phone"] = obj("phone", bm, ["phonebody"], .035, 4)
bm = bmesh.new(); uv = bm.loops.layers.uv.new("UVMap"); f = bm.faces.new([bm.verts.new((x, y, .1715)) for x, y in rr(1.5, 3.24, .19, 10)])
for l in f.loops: l[uv].uv = (l.vert.co.x / 1.5 + .5, l.vert.co.y / 3.24 + .5)
P["phonescreen"] = obj("phonescreen", bm, ["phonescreen"])
sw, sh = L["screen"][2:]; uvplane("screenface", sw - .16, sh - .16, .02, "screenface")
bm = bmesh.new(); ringm(bm, rr(sw + .12, sh + .12, .12), rr(sw - .14, sh - .14, .06), 0, .1, 0); P["screen"] = obj("screen", bm, ["bezel"], .02, 2)
# ---- the logo: A body, crossbar rail, knob (origin = logo centre, lying in xy, extruded up)
pts = [(214, 96), (298, 96), (416, 416), (336, 416), (256, 190), (176, 416), (96, 416)]; q = [((x - 256) / 100, -(y - 256) / 100) for x, y in pts][::-1]
bm = bmesh.new(); prism(bm, q, 0, .5); P["abody"] = obj("abody", bm, ["abody"], .055, 5, 20)
bm = bmesh.new(); prism(bm, rr(2.96, .2, .1, 8), 0, .1); P["abar"] = obj("abar", bm, ["abar"], .03, 3)
bm = bmesh.new(); lathe(bm, [(.42, 0, 1), (.49, .02, 1), (.49, .3, 1), (.47, .33, 1), (.385, .335, 1), (.37, .31, 0), (.36, .3, 0), (.001, .275, 0)], 96); prism(bm, rr(.13, .5, .064, 6), .27, .345, 2); P["aknob"] = obj("aknob", bm, ["aknobbody", "abar", "abody"], 0)
# ---- static chassis
def planeuv(name, x0, x1, y0, y1, m, M=Matrix()):
    bm = bmesh.new(); uv = bm.loops.layers.uv.new("UVMap"); f = bm.faces.new([bm.verts.new(M @ Vector((x, y, 0))) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))])
    for l, c in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): l[uv].uv = c
    return obj(name, bm, [m])
p = L["plate"]; plate = planeuv("plate", p["x0"], p["x1"], p["y0"], p["y1"], "plate")
br = L["bridge"]; BM = Matrix.Translation(br["base"]) @ Matrix.Rotation(radians(br["tilt"]), 4, "X"); bridge = planeuv("bridge", -8, 8, 0, br["h"], "bridge", BM)
top = BM @ Vector((0, br["h"], 0))
def boxuv(o, s):
    me = o.data; uv = me.uv_layers.new(name="UVMap") if not me.uv_layers else me.uv_layers[0]
    for f in me.polygons:
        k = max(range(3), key=lambda i: abs(f.normal[i])); ax = [(1, 2), (0, 2), (0, 1)][k]
        for li in f.loop_indices: c = me.vertices[me.loops[li].vertex_index].co; uv.data[li].uv = (c[ax[0]] * s, c[ax[1]] * s)
bm = bmesh.new(); boxm(bm, -8, 8, -4.55, 5.9, -.95, -.004); boxm(bm, -8, 8, 3.75, 3.76, -.1, .1); boxm(bm, -8, 8, top.y - .02, 5.9, .0, top.z); body = obj("body", bm, ["chassis"])
bm = bmesh.new(); prism(bm, [(-5.5 + .33 - .33 * cos(t), -.22 + .36 * sin(t)) for t in [pi * 2 * i / 28 for i in range(28)]], 0, 1); bm.free()
bm = bmesh.new(); prof = [(-5.02 + (.5 * (abs(cos(t)) ** .6) * (1 if cos(t) > 0 else -1)), -.32 + .47 * (abs(sin(t)) ** .6) * (1 if sin(t) > 0 else -1)) for t in [2 * pi * i / 40 for i in range(40)]]
A = [[bm.verts.new((x, y, z)) for y, z in prof] for x in (-7.98, 7.98)]; bm.faces.new(A[0]); bm.faces.new(A[1][::-1])
for i in range(40): bm.faces.new((A[0][i], A[1][i], A[1][(i + 1) % 40], A[0][(i + 1) % 40]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces); rest = obj("armrest", bm, ["leather"]); boxuv(rest, .45)
side = [(-5.7, -1.15), (-5.7, .02), (-5.45, .3), (3.45, .42), (3.95, .75), (top.y - .1, top.z + .22), (top.y + .2, top.z + .38), (6.0, top.z + .38), (6.1, -1.15)]
for s in (-1, 1):
    bm = bmesh.new(); f0, f1 = (8.0, 8.42) if s > 0 else (-8.42, -8.0); a = [bm.verts.new((f0, y, z)) for y, z in side]; b = [bm.verts.new((f1, y, z)) for y, z in side]; n = len(side); bm.faces.new(a); bm.faces.new(b[::-1])
    for i in range(n): bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = obj("cheek" + ("R" if s > 0 else "L"), bm, ["wood"], .09, 4, 15); boxuv(o, .16)
    # wood grain runs along the desk
    for d in o.data.uv_layers[0].data: d.uv = (d.uv[1], d.uv[0])
gx, gv, gw, gh = L["grille"]; bm = bmesh.new()
for i in range(int(gw / .13)):
    for j in range(int(gh / .13)):
        c = [bm.verts.new(BM @ Vector((gx - gw / 2 + .08 + i * .13 + (.065 if j % 2 else 0) + .042 * cos(k * pi / 4), gv - gh / 2 + .15 + j * .13 + .042 * sin(k * pi / 4), .004))) for k in range(8)]; bm.faces.new(c)
obj("grille", bm, ["void"])
bm = bmesh.new()
for x, y in [(sx * 7.8, y) for sx in (-1, 1) for y in (-4.3, -1.6, 1.0, 3.5)]:
    M = Matrix.Translation((x, y, 0)); st = len(bm.verts); lathe(bm, [(.085, 0, 0), (.085, .02, 0), (.06, .035, 0), (.045, .036, 0), (.04, .012, 1), (.001, .012, 1)], 20); bm.verts.ensure_lookup_table()
    for v in bm.verts[st:]: v.co = M @ v.co
obj("screws", bm, ["metal", "void"])
# ---- export (glb) before dressing the desk for the bake
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=OUT + "/console_raw.glb", export_format="GLB", use_selection=True, export_apply=True, export_image_format="JPEG", export_jpeg_quality=85)
print("TRIS", {o.name: sum(len(f.vertices) - 2 for f in o.data.polygons) for o in bpy.data.objects if o.type == "MESH"})
# ---- dress with every fixed part and bake AO
def put(n, x, y, z=0, M=None):
    o = bpy.data.objects.new("i_" + n, P[n].data); col.objects.link(o); o.matrix_world = (M or Matrix()) @ Matrix.Translation((x, y, z))
for o in P.values(): o.hide_render = True
for x, y in L["knobs"]: put("knob", x, y)
for x, y in L["buttons"]: put("button", x, y)
for x, y in L["pads"]: put("pad", x, y)
for x, y in L["jacks"]: put("jack", x, y); put("lamp", x + .2, y + .27)
ch = L["channels"]
for x in ch["x"]:
    put("slot", x, (ch["y0"] + ch["y1"]) / 2)
    for k in range(ch["leds"]): put("led", x + ch["ledDx"], ch["y0"] + (ch["y1"] - ch["y0"]) * k / (ch["leds"] - 1))
put("volume", *L["volume"]); put("phone", *L["phone"])
for x, v in L["vus"]: put("vu", x, v, 0, BM)
put("screen", *L["screen"][:2], 0, BM)
sc.render.engine = "CYCLES"; sc.cycles.samples = 96; sc.cycles.use_denoising = False
try:
    pr = bpy.context.preferences.addons["cycles"].preferences; pr.compute_device_type = "OPTIX"; pr.get_devices()
    for d in pr.devices: d.use = True
    sc.cycles.device = "GPU"
except Exception as e: print("CPU bake", e)
sc.world = bpy.data.worlds.new("w"); sc.world.light_settings.distance = 1.6
for o, w, h in ((plate, 2048, 1056), (bridge, 2048, 333)):
    im = bpy.data.images.new("ao_" + o.name, w, h); nt = o.data.materials[0].node_tree; t = nt.nodes.new("ShaderNodeTexImage"); t.image = im; nt.nodes.active = t; t.select = True
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type="AO", margin=2); im.filepath_raw = f"{OUT}/ao_{o.name}.png"; im.file_format = "PNG"; im.save()
print("DONE")
