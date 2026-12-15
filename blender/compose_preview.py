from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
import json

root = Path(__file__).resolve().parents[1]
canvas = Image.new("RGB", (1800, 1120), "#101c30")
d = ImageDraw.Draw(canvas)
font = "C:/Windows/Fonts/arial.ttf"
bold = "C:/Windows/Fonts/arialbd.ttf"
title = ImageFont.truetype(bold, 38)
label = ImageFont.truetype(bold, 26)
small = ImageFont.truetype(font, 18)
d.text((50, 32), "TOONSTRIKE / CHARACTER + WEAPON MODELS", font=title, fill="#eff7ff")
d.text(
    (51, 85),
    "Blender source + GLB  |  stylized game assets  |  reference-inspired proportions",
    font=small,
    fill="#8aa7be",
)


def paste(name, box):
    im = Image.open(root / ".test-artifacts" / name).convert("RGBA")
    im = im.crop(im.getbbox())
    im.thumbnail((box[2], box[3]), Image.Resampling.LANCZOS)
    canvas.paste(
        im, (box[0] + (box[2] - im.width) // 2, box[1] + (box[3] - im.height) // 2), im
    )


d.rounded_rectangle((35, 133, 750, 1080), radius=25, fill="#192941")
paste("agent.png", (40, 150, 475, 800))
paste("agent-back.png", (466, 315, 275, 570))
d.text((65, 972), "AGENT / TEAM BLUE + RED", font=label, fill="#edf6ff")
d.text(
    (65, 1014),
    "1.67 m  /  14,988 triangles  /  7 base clips",
    font=small,
    fill="#8aa7be",
)
counts = {
    a["asset"]: a["triangles"]
    for a in json.loads((root / ".test-artifacts/models-qa.json").read_text())
}
for i, (asset, color) in enumerate(
    [("ak47", "#ffae5e"), ("m416", "#6ce7ff"), ("awm", "#dbff78")]
):
    tri = f"{counts[asset]:,}"
    y = 133 + i * 317
    d.rounded_rectangle((775, y, 1765, y + 295), radius=25, fill="#192941")
    d.text((804, y + 19), asset.upper(), font=label, fill=color)
    d.text((1480, y + 23), tri + " triangles", font=small, fill="#8aa7be")
    paste(asset + ".png", (805, y + 58, 930, 214))
canvas.save(root / "docs/models.jpg", quality=94)
