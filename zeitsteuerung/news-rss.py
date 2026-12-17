import urllib.request, xml.etree.ElementTree as ET, json, sys
from email.utils import parsedate_to_datetime
from zoneinfo import ZoneInfo
def extract(blob):
    root=ET.fromstring(blob)
    if root.tag!='rss': raise ValueError('Kein RSS-Dokument')
    items=[]
    for item in root.findall('./channel/item'):
        try:
            date=parsedate_to_datetime(item.findtext('pubDate')).astimezone(ZoneInfo('Atlantic/Canary')).date().isoformat()
            items.append(dict(title=item.findtext('title'),sourceUrl=item.findtext('link'),publishedDate=date))
        except (ValueError,TypeError,AttributeError): continue
    if not items: raise ValueError('Keine lesbaren Meldungen')
    return items
if __name__=='__main__':
    with urllib.request.urlopen(sys.argv[1],timeout=20) as r:
        blob=r.read(4000001)
    if len(blob)>4000000: raise ValueError('RSS zu gross')
    print(json.dumps(extract(blob),ensure_ascii=False))
