"""snapvine.py: the Snapvine: a flytrap that got tired of flies."""
import plants as V

KIND = V.Kind('snapvine')
def bones(): return V.bones(KIND)
def build(lod): return V.build(KIND, lod)
def paint(w, ao, size=2048): return V.paint(w, ao, size)


ATLAS = 512; ATLAS_PHONE = 512; REACH = 0.25
VIEW = dict(at=(0, 0.78, 0.05), span=2.3)
STRIP = dict(at=(0, 0.75, 0.15), span=2.9)
