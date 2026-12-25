"""Build the PARKUS display face from an unmodified texgyretermes-math.otf."""

import argparse
from pathlib import Path
from string import ascii_uppercase

from fontTools import subset
from fontTools.ttLib import TTFont


def build(source, destination):
    font = TTFont(source, recalcTimestamp=False)
    original = font.getBestCmap()
    exceptions = dict(zip("CHNPQRZ", (0x2102, 0x210D, 0x2115, 0x2119, 0x211A, 0x211D, 0x2124)))
    display = {
        ord(letter): original[exceptions.get(letter, 0x1D538 + offset)]
        for offset, letter in enumerate(ascii_uppercase)
    }
    for table in font["cmap"].tables:
        if table.isUnicode():
            table.cmap = display.copy()
    for tag in ("MATH", "GSUB", "GPOS", "GDEF", "FFTM"):
        if tag in font:
            del font[tag]

    family = "Parkus Blackboard"
    postscript = "ParkusBlackboard-Regular"
    names = font["name"]
    identity = {
        1: family, 2: "Regular", 3: postscript + "-1.0", 4: family,
        5: "Version 1.0", 6: postscript, 16: family, 17: "Regular",
        10: "Modified TeX Gyre Termes Math. See MANIFEST-parkus-blackboard.txt for changes and source.",
        13: "GUST Font License and LaTeX Project Public License 1.3c or later.",
        14: "https://ctan.org/license/gfl",
    }
    for name_id, value in identity.items():
        names.removeNames(nameID=name_id)
        names.setName(value, name_id, 3, 1, 0x0409)
    for name_id in (18, 20, 21, 22, 25):
        names.removeNames(nameID=name_id)
    cff = font["CFF "].cff
    cff.fontNames = [postscript]
    cff.topDictIndex[0].FamilyName = family
    cff.topDictIndex[0].FullName = family

    options = subset.Options()
    options.name_IDs = ["*"]
    converter = subset.Subsetter(options=options)
    converter.populate(unicodes=display)
    converter.subset(font)
    font.flavor = "woff"
    font.save(destination)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    build(args.source, args.destination)
