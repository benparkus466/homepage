"""Update the static FX exhibit from Woori Bank's public KRW tables. Python 3.10+, no key."""
import json
import re
from datetime import date, datetime, timedelta
from html.parser import HTMLParser
from pathlib import Path
from time import sleep
from urllib.request import urlopen

OUT = Path(__file__).resolve().parents[1] / 'public/1co/fx/rates.json'
TODAY = 'https://spib.wooribank.com/pib/Dream?withyou=CMCOM0295'
MONTH = 'https://spot.wooribank.com/pot/Dream?withyou=CMCOM0298'
CODES = 'USD JPY EUR GBP CNY AUD CAD CHF'.split()


class Quotes(HTMLParser):
    def __init__(self):
        super().__init__()
        self.rows, self.values, self.cell = [], [], None

    def handle_starttag(self, tag, attrs):
        if tag == 'tr':
            self.row = []
        if tag in ('td', 'dd'):
            self.cell = []

    def handle_data(self, text):
        if self.cell is not None:
            self.cell.append(text.strip())

    def handle_endtag(self, tag):
        if tag in ('td', 'dd') and self.cell is not None:
            item = ' '.join(filter(None, self.cell))
            (self.row if tag == 'td' else self.values).append(item)
            self.cell = None
        if tag == 'tr' and self.row:
            self.rows.append(self.row)


def read(url):
    parser = Quotes()
    with urlopen(url, timeout=12) as resp:
        parser.feed(resp.read().decode('utf-8'))
    return parser


def rates(row, cols):
    # Published KRW per unit (per 100 JPY), in hundredths of a won.
    values = [int(row[i].split()[0].replace(',', '').replace('.', '')) for i in cols]
    if not all(re.fullmatch(r'[0-9,]+\.\d{2}', row[i].split()[0]) for i in cols):
        raise ValueError(row)
    base, buy, sell, send, receive = values
    if not (0 < sell <= base <= buy and 0 < receive <= base <= send and buy < 2*base):
        raise ValueError(row)
    return values


def current():
    page = read(TODAY)
    stamp = datetime.strptime(page.values[0], '%Y.%m.%d %H:%M:%S')
    quotes = {r[0]: rates(r, (9, 4, 6, 2, 3)) for r in page.rows if r[0] in CODES}
    if set(quotes) != set(CODES):
        raise ValueError('Missing currencies')
    return stamp, quotes


def update(data, stamp, quotes):
    day = stamp.date().isoformat()
    for code, quote in quotes.items():
        rows = data['series'][code]
        if rows and rows[-1][0] > day:
            raise ValueError('Older quote')
        if rows and rows[-1][0] == day:
            rows.pop()
        rows.append([day] + quote)
    data['asOf'] = stamp.isoformat() + '+09:00'
    return data


def download():
    stamp, reference = current()
    today = stamp.date()
    start = today - timedelta(days=94)
    data = {'series': {}}
    for code in CODES:
        rows = {}
        cursor = today.replace(day=1)
        while cursor >= start.replace(day=1):
            ym = cursor.strftime('%Y%m')
            page = read(f'{MONTH}&INQ_DIS={code}&INQ_DIS_K={code}&BAS_DT={ym}')
            month = {}
            for row in page.rows:
                if not re.fullmatch(r'\d{4}\.\d\d\.\d\d', row[0]):
                    continue
                day = date.fromisoformat(row[0].replace('.', '-'))
                if day.strftime('%Y%m') != ym:
                    raise ValueError((code, ym, day))
                month[day] = rates(row, (6, 3, 4, 1, 2))
            if not month and cursor.month != today.month:
                raise ValueError((code, ym, 'No observations'))
            rows.update(month)
            cursor = (cursor - timedelta(days=1)).replace(day=1)
            sleep(.35)
        if not rows or abs(rows[max(rows)][0] / reference[code][0] - 1) > .1:
            raise ValueError((code, 'Daily and monthly units disagree'))
        data['series'][code] = [[d.isoformat()] + rows[d] for d in sorted(rows) if start <= d <= today]
        print(code, len(data['series'][code]), flush=True)
    return update(data, stamp, reference)


if __name__ == '__main__':
    data = download()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, separators=(',', ':')) + '\n', encoding='utf-8', newline='\n')
    print(data['asOf'])
