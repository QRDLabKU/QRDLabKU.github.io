#!/usr/bin/env python3
"""Creates the small, web-sized images used by the site from the originals in Images/.

Member portraits:   python3 tools/make_photos.py member Images/JunSik.JPG junsik 100
    crops the picture to the 4:5 portrait frame and writes
    assets/img/members/<name>-270.jpg and <name>-540.jpg (for sharp displays).
    The last number says where the person sits in the original, from 0 (left edge)
    to 100 (right edge); 50 is the centre.

News or event pictures:   python3 tools/make_photos.py picture Images/QRDatKPS2026.jpeg news/kps-fall-2026
    writes assets/img/<name>-640.jpg and <name>-1280.jpg without cropping.

Run without arguments to rebuild all images listed at the bottom of this file.
Needs the Pillow package (pip3 install pillow).
"""
import os, sys
try:
    from PIL import Image, ImageOps
except ImportError:
    sys.exit("Please install Pillow first:  pip3 install pillow")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def save(img, rel, quality=76):
    path = os.path.join(ROOT, rel); os.makedirs(os.path.dirname(path), exist_ok=True)
    img.convert("RGB").save(path, "JPEG", quality=quality, optimize=True, progressive=True)
    print(f"  {rel:48s} {img.width}x{img.height}  {os.path.getsize(path) / 1024:5.0f} kB")

def member(src, name, focus=50):
    img = ImageOps.exif_transpose(Image.open(os.path.join(ROOT, src)))
    w, h = img.size; cw = min(w, round(h * 4 / 5)); ch = min(h, round(cw * 5 / 4))
    x = round((w - cw) * float(focus) / 100); y = (h - ch) // 2
    crop = img.crop((x, y, x + cw, y + ch))
    for width in (270, 540):
        save(crop.resize((width, round(width * 5 / 4)), Image.LANCZOS), f"assets/img/members/{name}-{width}.jpg")

def picture(src, name, widths=(640, 1280)):
    img = ImageOps.exif_transpose(Image.open(os.path.join(ROOT, src)))
    for width in widths:
        wd = min(width, img.width)
        save(img.resize((wd, round(img.height * wd / img.width)), Image.LANCZOS), f"assets/img/{name}-{width}.jpg")

if __name__ == "__main__":
    a = sys.argv[1:]
    if a and a[0] == "member": member(a[1], a[2], a[3] if len(a) > 3 else 50)
    elif a and a[0] == "picture": picture(a[1], a[2])
    elif not a:
        member("Images/Alexander.jpg", "alexander", 100)
        member("Images/JunSik.JPG", "junsik", 100)
        member("Images/Songmin.JPG", "songmin", 0)
        member("Images/Gyueun.JPG", "gyueun", 8)
        member("Images/Yooho.JPG", "yooho", 80)
        member("Images/Azli.JPG", "azli", 0)
        picture("Images/QRDatKPS2026.jpeg", "news/kps-fall-2026")
    else: sys.exit(__doc__)
