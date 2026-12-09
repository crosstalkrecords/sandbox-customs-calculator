#!/usr/bin/env python3
"""Embed only public in-stock vinyl fields for instant category sorting.

The input is the filtered Common Ground admin export. Never commit that CSV:
it contains private supplier, cost and comment columns.
"""
import argparse
import importlib.util
import json
from pathlib import Path

spec = importlib.util.spec_from_file_location('shop_seed', Path(__file__).with_name('build-shop-all-seed.py'))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
build = module.build


def category_rows(public_rows, used):
    result = []
    for item in public_rows:
        if item['media'] != 'Vinyl' or not item['path'].startswith('/release/'):
            continue
        offers = sorted((offer for offer in item['offers'] if offer['used'] is used),
                        key=lambda offer: offer['price'])
        if not offers:
            continue
        result.append({
            'id': item['id'], 'path': item['path'], 'artist': item['artist'],
            'title': item['title'], 'image': item['image'],
            'price': offers[0]['price'], 'offerCount': len(offers),
            'condition': 'Used' if used else 'New',
            'preOrder': offers[0]['preOrder'],
            'genres': item['genres'], 'formats': item['formats'],
            'year': item['year'], 'country': item['country'],
        })
    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('filtered_csv', type=Path)
    parser.add_argument('source_js', type=Path)
    parser.add_argument('output_js', type=Path)
    args = parser.parse_args()
    public = build(args.filtered_csv)
    seed = {'at': public['at'], 'rows': {
        'sealed': category_rows(public['rows'], False),
        'used': category_rows(public['rows'], True),
    }}
    assert 500 <= len(seed['rows']['sealed']) < 1000
    assert 500 <= len(seed['rows']['used']) < 1000
    source = args.source_js.read_text()
    marker = '/* PUBLIC_VINYL_SEED_PLACEHOLDER */'
    assert source.count(marker) == 1
    source = source.replace(marker,
        'const PUBLIC_VINYL_SEED=' + json.dumps(seed, ensure_ascii=False, separators=(',', ':')) + ';')
    args.output_js.write_text(source)
    print(f"{len(seed['rows']['sealed'])} sealed, {len(seed['rows']['used'])} used; "
          f"{args.output_js.stat().st_size} JS bytes")


if __name__ == '__main__':
    main()
