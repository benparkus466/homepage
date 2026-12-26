# Only the signs the page uses, from STIX General (SIL Open Font License 1.1, reserved name STIX Fonts), so the cut font has a name of its own
import re,os,matplotlib
from fontTools import subset
from fontTools.ttLib import TTFont
here=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','public','maths'); src=os.path.join(matplotlib.get_data_path(),'fonts','ttf')
t=open(os.path.join(here,'logic.js'),encoding='utf-8').read(); want=set(map(chr,range(32,127)))|{c for c in t if ord(c)>127 and c not in '’°ö'}|{'\u00a0'}
for f,o,n in (('STIXGeneral.ttf','signs.woff','Maths Signs'),('STIXGeneralItalic.ttf','signs-italic.woff','Maths Signs Italic')):
    F=TTFont(os.path.join(src,f)); have=set(F.getBestCmap()); print(f,'missing',[c for c in want if ord(c) not in have])
    op=subset.Options(); op.flavor='woff'; op.name_IDs=['*']; op.layout_features=['kern']; s=subset.Subsetter(op); s.populate(unicodes=[ord(c) for c in want]); s.subset(F)
    for r in F['name'].names:
        if r.nameID in(1,3,4,6,16): F['name'].setName(n.replace(' ','') if r.nameID==6 else n,r.nameID,r.platformID,r.platEncID,r.langID)
        if r.nameID==7: F['name'].removeNames(nameID=7)
    F.flavor='woff'; F.save(os.path.join(here,o)); print(o,os.path.getsize(os.path.join(here,o)),'line',F['hhea'].ascent,F['hhea'].descent,F['head'].unitsPerEm)
open(os.path.join(here,'signs-licence.txt'),'w',encoding='utf-8').write('signs.woff and signs-italic.woff are cut from STIX General and carry another name, as its licence asks.\n\n'+open(os.path.join(src,'LICENSE_STIX'),encoding='utf-8',errors='replace').read())
