"""Ikona i animacja Audio i Płyty by Paker (rysowane wektorowo, przezroczyste tło).
Uruchom: python3 art/icon.py  ->  art/icon.png, art/icon-anim.webp, art/icon.ico, art/installer/*.bmp"""
import cairocffi as cairo, math, os, colorsys
OUT = os.path.dirname(os.path.abspath(__file__))
S = 512
ORANGE = (0.94, 0.54, 0.14)
BLUE = (0.30, 0.66, 1.0)


def glow(c, draw, color, width, layers=((14, .10), (8, .18), (4, .35))):
    for w, a in layers:
        c.set_source_rgba(*color, a); c.set_line_width(width + w); draw(); c.stroke()
    c.set_source_rgb(*color); c.set_line_width(width); draw(); c.stroke()


def bicep(c, x, y, s, color, a=1.0):
    """Znak Paker: napięty biceps (kontur)."""
    c.save(); c.translate(x, y); c.scale(s, s)
    def p():
        c.move_to(28, 30); c.curve_to(10, 34, -14, 34, -24, 26)
        c.curve_to(-36, 16, -40, -8, -34, -22)
        c.curve_to(-32, -32, -24, -38, -16, -36)
        c.curve_to(-6, -34, -4, -26, -10, -22)
        c.curve_to(-16, -18, -18, -10, -16, -2)
        c.curve_to(-8, -18, 18, -22, 30, -6)
        c.curve_to(38, 4, 38, 22, 28, 30)
        c.close_path()
        c.move_to(-26, -26); c.curve_to(-22, -24, -18, -26, -16, -30)
    c.set_line_join(cairo.LINE_JOIN_ROUND); c.set_line_cap(cairo.LINE_CAP_ROUND)
    glow(c, p, color, 4.2, ((10, .12*a), (5, .25*a)))
    c.restore()


def disc(c, cx, cy, R, rot):
    """Płyta CD: srebrna z tęczowym połyskiem, który obraca się razem z płytą."""
    # cień
    c.save(); c.translate(cx + 6, cy + 10); c.arc(0, 0, R, 0, 2*math.pi); c.restore()
    c.set_source_rgba(0, 0, 0, .35); c.fill()
    # podstawa
    c.arc(cx, cy, R, 0, 2*math.pi)
    g = cairo.RadialGradient(cx, cy, R*.2, cx, cy, R)
    g.add_color_stop_rgb(0, .86, .88, .92); g.add_color_stop_rgb(1, .62, .66, .74); c.set_source(g); c.fill()
    # tęczowe smugi (segmenty kołowe)
    c.save(); c.arc(cx, cy, R-2, 0, 2*math.pi); c.clip()
    N = 180
    for i in range(N):
        a0 = 2*math.pi*i/N + rot; a1 = 2*math.pi*(i+1)/N + rot + .004
        u = i / N
        # dwa tęczowe pasy naprzeciw siebie
        w = max(0.0, math.cos(4*math.pi*u)) ** 3
        hue = (2*u) % 1.0
        r, gg, b = colorsys.hsv_to_rgb(hue, .75, 1.0)
        c.move_to(cx, cy); c.arc(cx, cy, R, a0, a1); c.close_path()
        c.set_source_rgba(r, gg, b, .55*w); c.fill()
    # jasne odbicie
    for i in range(N):
        a0 = 2*math.pi*i/N + rot + 1.1; a1 = a0 + 2*math.pi/N + .004
        w = max(0.0, math.cos(2*math.pi*i/N)) ** 12
        c.move_to(cx, cy); c.arc(cx, cy, R, a0, a1); c.close_path()
        c.set_source_rgba(1, 1, 1, .55*w); c.fill()
    # rowki (delikatne pierścienie)
    for k in range(10):
        rr = R*.42 + k*(R*.56)/10
        c.arc(cx, cy, rr, 0, 2*math.pi); c.set_source_rgba(1, 1, 1, .07); c.set_line_width(1.2); c.stroke()
    c.restore()
    # brzeg
    c.arc(cx, cy, R-1, 0, 2*math.pi); c.set_source_rgba(1, 1, 1, .45); c.set_line_width(2); c.stroke()
    # przezroczysty pierścień środka i dziura
    c.arc(cx, cy, R*.30, 0, 2*math.pi); c.set_source_rgba(.80, .84, .90, .55); c.fill()
    c.arc(cx, cy, R*.30, 0, 2*math.pi); c.set_source_rgba(1, 1, 1, .5); c.set_line_width(1.5); c.stroke()
    # etykieta środka (granatowa, z pomarańczowym znakiem Paker) – kręci się z płytą
    c.arc(cx, cy, R*.24, 0, 2*math.pi)
    g = cairo.RadialGradient(cx, cy, 2, cx, cy, R*.24); g.add_color_stop_rgb(0, .10, .18, .34); g.add_color_stop_rgb(1, .05, .09, .19)
    c.set_source(g); c.fill()
    def ring(): c.new_sub_path(); c.arc(cx, cy, R*.24, 0, 2*math.pi)
    glow(c, ring, ORANGE, 3, ((8, .12), (4, .25)))
    c.save(); c.translate(cx, cy); c.rotate(rot)
    bicep(c, 0, -R*.12, .55, ORANGE)
    c.restore()
    c.set_operator(cairo.OPERATOR_CLEAR); c.arc(cx, cy, R*.075, 0, 2*math.pi); c.fill(); c.set_operator(cairo.OPERATOR_OVER)
    c.arc(cx, cy, R*.075, 0, 2*math.pi); c.set_source_rgba(.4, .45, .55, .9); c.set_line_width(2); c.stroke()


def note(c, x, y, s, a=1.0):
    """Nuta (ósemka podwójna) z poświatą."""
    c.save(); c.translate(x, y); c.scale(s, s)
    def heads():
        c.new_sub_path(); c.save(); c.translate(-30, 40); c.rotate(-.45); c.scale(1.35, 1); c.arc(0, 0, 15, 0, 2*math.pi); c.restore()
        c.new_sub_path(); c.save(); c.translate(40, 26); c.rotate(-.45); c.scale(1.35, 1); c.arc(0, 0, 15, 0, 2*math.pi); c.restore()
    def stems():
        c.move_to(-12, 36); c.line_to(-12, -52); c.move_to(58, 22); c.line_to(58, -66)
    def beam():
        c.move_to(-12, -52); c.line_to(58, -66); c.line_to(58, -48); c.line_to(-12, -34); c.close_path()
    for w, al in ((16, .10), (9, .2)):
        c.set_source_rgba(*ORANGE, al*a); c.set_line_width(w); heads(); c.stroke(); stems(); c.stroke(); beam(); c.stroke()
    c.set_source_rgba(*ORANGE, a); heads(); c.fill(); beam(); c.fill()
    c.set_line_width(7); c.set_line_cap(cairo.LINE_CAP_ROUND); stems(); c.stroke()
    c.restore()


def frame(t=None):
    """t=None: ikona statyczna; t w [0,1): klatka animacji (płyta się kręci, słupki korektora skaczą, nuta podskakuje)."""
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, S, S); c = cairo.Context(surf)
    ph = 0.0 if t is None else t
    # cień pod całością
    c.save(); c.translate(256, 482); c.scale(1, .10); c.arc(0, 0, 220, 0, 2*math.pi); c.restore()
    g = cairo.RadialGradient(256, 482, 0, 256, 482, 220); g.add_color_stop_rgba(0, 0, 0, 0, .35); g.add_color_stop_rgba(1, 0, 0, 0, 0); c.set_source(g); c.fill()
    # płyta
    disc(c, 222, 238, 200, -2*math.pi*ph)
    # panel z falą dźwięku (prawy dół)
    px, py, pw, ph2 = 262, 318, 226, 150
    def rr(x, y, w, h, r):
        c.new_sub_path(); c.arc(x+w-r, y+r, r, -math.pi/2, 0); c.arc(x+w-r, y+h-r, r, 0, math.pi/2)
        c.arc(x+r, y+h-r, r, math.pi/2, math.pi); c.arc(x+r, y+r, r, math.pi, 1.5*math.pi); c.close_path()
    rr(px+4, py+8, pw, ph2, 26); c.set_source_rgba(0, 0, 0, .35); c.fill()
    rr(px, py, pw, ph2, 26)
    g = cairo.LinearGradient(0, py, 0, py+ph2); g.add_color_stop_rgb(0, .10, .17, .31); g.add_color_stop_rgb(1, .04, .08, .17); c.set_source(g); c.fill()
    rr(px, py, pw, ph2, 26); c.set_source_rgba(*BLUE, .35); c.set_line_width(2); c.stroke()
    n = 9; bw = 14; gap = (pw - 36 - n*bw) / (n-1)
    base = [.45, .7, .95, .6, .85, .5, .75, .4, .6]
    for i in range(n):
        v = base[i] if t is None else .25 + .7*abs(math.sin(math.pi*(2*ph + i*0.37)))
        h = 18 + v*(ph2-48)
        x = px + 18 + i*(bw+gap); y = py + ph2 - 18 - h
        g = cairo.LinearGradient(0, y, 0, y+h); g.add_color_stop_rgb(0, 1, .72, .38); g.add_color_stop_rgb(1, *ORANGE)
        rr(x, y, bw, h, 6); c.set_source(g); c.fill()
    # nuta nad panelem
    bob = 0 if t is None else -8*math.sin(2*math.pi*ph)
    note(c, 410, 238 + bob, .95)
    return surf


if __name__ == '__main__':
    from PIL import Image
    import io
    def pil(s):
        b = io.BytesIO(); s.write_to_png(b); b.seek(0); return Image.open(b).convert('RGBA')
    icon = pil(frame()); icon.save(os.path.join(OUT, 'icon.png'))
    N = 32
    fr = [pil(frame(i / N)).resize((256, 256), Image.LANCZOS) for i in range(N)]
    fr[0].save(os.path.join(OUT, 'icon-anim.webp'), save_all=True, append_images=fr[1:], duration=60, loop=0, lossless=False, quality=88, method=4)
    icon.save(os.path.join(OUT, 'icon.ico'), sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    def panel(im, w, h, size, y):
        bg = Image.new('RGBA', (w, h), (15, 20, 32, 255)); ic = im.resize((size, size), Image.LANCZOS)
        bg.alpha_composite(ic, ((w-size)//2, y)); return bg.convert('RGB')
    INS = os.path.join(OUT, 'installer'); os.makedirs(INS, exist_ok=True)
    panel(icon, 328, 628, 280, 150).save(os.path.join(INS, 'welcome.bmp'))
    for i, k in enumerate((0, 8, 16, 24)): panel(pil(frame(k / N)), 328, 628, 280, 150).save(os.path.join(INS, f'welcome-{i+1}.bmp'))
    hb = Image.new('RGBA', (150, 57), (255, 255, 255, 255)); hb.alpha_composite(icon.resize((52, 52), Image.LANCZOS), (94, 2)); hb.convert('RGB').save(os.path.join(INS, 'header.bmp'))
    print('ok')
