"""Misst die erzeugten PDFs nach: Seitengröße, Falz-/Lochmarken, Text innerhalb der Ränder."""
import sys, glob, os
import pdfplumber

MM = 72 / 25.4
fehler, seiten = [], 0
dateien = sorted(glob.glob(os.path.join(sys.argv[1], "*.pdf")))
for pfad in dateien:
    name = os.path.basename(pfad)
    with pdfplumber.open(pfad) as pdf:
        n = len(pdf.pages)
        for i, s in enumerate(pdf.pages, 1):
            seiten += 1
            quer = name == "skizze.pdf"
            soll = (297, 210) if quer else (210, 297)
            if abs(s.width / MM - soll[0]) > 0.01 or abs(s.height / MM - soll[1]) > 0.01:
                fehler.append(f"{name} S{i}: Format {s.width/MM:.2f}x{s.height/MM:.2f}")
            marken = sorted(round(l["top"] / MM, 2) for l in s.lines if l["x1"] / MM <= 11.01 and abs(l["top"] - l["bottom"]) < 0.01)
            if marken != ([] if quer else [105.0, 148.5, 210.0]):
                fehler.append(f"{name} S{i}: Marken {marken}")
            for w in s.extract_words():
                if w["x0"] < 24.4 * MM or w["x1"] > (soll[0] - 19.4) * MM or w["bottom"] > (soll[1] - 5) * MM or w["top"] < 10 * MM:
                    fehler.append(f"{name} S{i}: Text außerhalb: {w['text'][:30]} x={w['x0']/MM:.1f}-{w['x1']/MM:.1f} y={w['top']/MM:.1f}")
            if f"Seite {i} von {n}" not in s.extract_text():
                fehler.append(f"{name} S{i}: Seitenzahl fehlt")
print(f"{len(dateien)} Dateien, {seiten} Seiten, {len(fehler)} Fehler")
print("\n".join(fehler[:30]))
sys.exit(1 if fehler or len(dateien) != 14 else 0)
