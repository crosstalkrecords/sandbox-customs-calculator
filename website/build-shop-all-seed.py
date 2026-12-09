#!/usr/bin/env python3
"""Build a public Shop All seed from a filtered Common Ground listings CSV.

Input must be the admin export with Published and In stock filters applied.
The output contains only fields already visible in the public store. Never
commit the input CSV: it also contains costs, supplier and private notes.
"""
import argparse
import csv
import json
import re
from collections import OrderedDict
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path
from urllib.parse import urlsplit

HOST = 'www.crosstalkrecords.com'
IMAGE_HOSTS = {
    'creators-images-production.fra1.cdn.digitaloceanspaces.com',
    'static.common-ground.io',
    'static-production.fra1.cdn.digitaloceanspaces.com',
    'i.discogs.com',
}
TYPES = {'ReleaseItem': 'release', 'ProductItem': 'product', 'BookItem': 'book'}


def split_values(value):
    return [s.strip() for s in value.split(';') if s.strip()]


def formats(value):
    parts = []
    for chunk in split_values(value):
        match = re.match(r'^\s*(?:\d+x\s+)?([^()]+?)(?:\s*\(([^)]*)\))?\s*$', chunk)
        if not match:
            continue
        parts.extend([match.group(1).strip(), *(v.strip() for v in (match.group(2) or '').split(','))])
    return list(dict.fromkeys(v for v in parts if v))


def item_path(row):
    url = urlsplit(row['item_eshop_link'])
    typ = TYPES.get(row['item_type'])
    if url.scheme != 'https' or url.netloc != HOST or url.query or url.fragment or not typ:
        raise ValueError('Unexpected public item link')
    if not re.fullmatch(fr'/{typ}/{re.escape(row["item_id"])}/[^/?#]+', url.path):
        raise ValueError('Item link does not match ID and type')
    return url.path


def image_url(value):
    if not value:
        return None
    url = urlsplit(value)
    if url.scheme != 'https' or url.hostname not in IMAGE_HOSTS or url.query or url.fragment:
        return None
    if re.search(r'/MissingItem_[^/]*\.(?:jpe?g|png|webp)$', url.path, re.I):
        return None
    return value


def build(input_csv):
    grouped = OrderedDict()
    with open(input_csv, encoding='utf-8-sig', newline='') as handle:
        for row in csv.DictReader(handle):
            if not row['item_id']:  # The export ends with a totals row.
                continue
            stock = row['listing_stock_quantity']
            if row['listing_status'] != 'published' or not (stock == 'UNTRACKED' or stock.isdigit() and int(stock) > 0):
                raise ValueError('Export includes a non-public or out-of-stock listing')
            item_id = row['item_id']
            if not item_id.isdigit():
                raise ValueError('Unexpected item ID')
            if item_id not in grouped:
                artist = row['release_artists_formatted'].strip() if row['item_type'] == 'ReleaseItem' else ''
                title = row['item_title'].strip()
                fmt = formats(row['release_formats'])
                year = row['release_year'].strip()
                if not re.fullmatch(r'(?:18|19|20)\d{2}', year):
                    year = ''
                grouped[item_id] = {
                    'id': item_id, 'path': item_path(row), 'position': len(grouped),
                    'title': title or 'Untitled',
                    'artist': artist or ('Various' if row['item_type'] == 'ReleaseItem' else ''),
                    'sortName': artist or title or 'Untitled',
                    'media': ('Vinyl' if 'Vinyl' in fmt else 'CD' if 'CD' in fmt else 'Other music')
                        if row['item_type'] == 'ReleaseItem' else 'Shop goods',
                    'formats': fmt,
                    'genres': split_values(row['release_genres']),
                    'country': row['release_country'].strip(),
                    'year': year, 'image': image_url(row['item_image_link']), 'offers': [],
                }
            result = grouped[item_id]
            if result['path'] != item_path(row):
                raise ValueError('Conflicting public links for one item')
            price = Decimal(row['listing_price'])
            if not price.is_finite() or price < 0:
                raise ValueError('Invalid public listing price')
            result['offers'].append({
                'price': float(price), 'used': row['listing_second_hand'].upper() == 'TRUE',
                'preOrder': row['listing_pre_order'].upper() == 'TRUE',
            })
    if not 1000 <= len(grouped) <= 3000:
        raise ValueError(f'Unexpected item count: {len(grouped)}')
    return {'at': int(datetime.now(timezone.utc).timestamp() * 1000), 'rows': list(grouped.values())}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('filtered_csv', type=Path)
    parser.add_argument('source_js', type=Path)
    parser.add_argument('output_js', type=Path)
    args = parser.parse_args()
    seed = build(args.filtered_csv)
    source = args.source_js.read_text()
    assert source.count('/* PUBLIC_SEED_PLACEHOLDER */') == 1
    source = source.replace('/* PUBLIC_SEED_PLACEHOLDER */',
        'const PUBLIC_SEED=' + json.dumps(seed, ensure_ascii=False, separators=(',', ':')) + ';')
    args.output_js.write_text(source)
    print(f'{len(seed["rows"])} public items; {args.output_js.stat().st_size} JS bytes; captured {seed["at"]}')


if __name__ == '__main__':
    main()
