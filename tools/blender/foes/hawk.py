"""hawk.py: the Ash Hawk: soot and embers: a hawk that nests in a volcano, with its wingtips still alight."""
import birds as B

KIND = B.Kind('hawk', size=0.92, span=0.94, chord=0.95, tail=1.0, crest=1.25, tris=0.92, shine=1.0,
              back=0x5E3A56, back2=0x341E3C, front=0xF2C8A0, front2=0xC07A6A, bar=0x8A4C5A, tip=0xFF6A24, hot=0xFFC040, brow=0x3E2440, beak=0xFFB02E, beak2=0xC8602A, beak3=0xFFE08A, iris=0xFF8A1E, ink=0x24122E)
def bones(): return B.bones(KIND)
def build(lod): return B.build(KIND, lod)
def paint(w, ao, size=2048): return B.paint(w, ao, size)


ATLAS = 512; ATLAS_PHONE = 512; REACH = 0.25
VIEW = dict(at=(0, 0.05, 0.0), span=3.0)
STRIP = dict(at=(0, 0.05, 0.0), span=3.6)
