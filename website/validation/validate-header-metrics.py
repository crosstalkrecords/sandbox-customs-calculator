#!/usr/bin/env python3
"""Validate captured browser geometry against the Crosstalk route contract.

This reads measurements, never CSS or application source. It does not open a
browser, change the site, or mark unrelated functional/manual checks complete.
"""
import argparse
from collections import defaultdict
import json
import math
from pathlib import Path
import re
import sys


def numeric(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


def family(value):
    return re.sub(r"[\s\"']+", "", str(value)).lower()


def validate(data, contract):
    errors, warnings, groups, summaries = [], [], defaultdict(list), []
    routes = {r['path']: r for r in contract['routes'] if r['family'] == 'image-hero'}
    available_viewports = {v['name']: v for v in contract['required_viewports']}
    environment = data.get('environment', 'inactive-theme')
    environment_groups = contract.get('required_viewport_groups_by_environment')
    if environment_groups is not None:
        if environment not in environment_groups:
            return {'ok': False, 'errors': [f'Unknown capture environment {environment!r}.'], 'warnings': [], 'groups': []}
        required = {name: available_viewports[name] for name in environment_groups[environment]}
    else:
        required = available_viewports
    geom = float(contract.get('geometry_expectations', {}).get('max_cross_route_difference_css_px', 1))
    typography = 0.25
    overflow = 1.0
    if len(routes) != 10:
        errors.append(f'Contract must name the 10 audited image-header routes; found {len(routes)}.')
    if data.get('schemaVersion') != 1:
        errors.append('Input schemaVersion must be 1.')
    if not isinstance(data.get('samples'), list) or not data['samples']:
        return {'ok': False, 'errors': errors + ['Input samples must be a nonempty array.'], 'warnings': [], 'groups': []}

    def check(condition, message):
        if not condition:
            errors.append(message)

    def compare(items, name, getter, tolerance):
        values = [(getter(s), s['route'] + ':' + s['view']) for s in items]
        lo, hi = min(values), max(values)
        if hi[0] - lo[0] > tolerance:
            errors.append(f'{name}: {lo[0]:.3f} ({lo[1]}) to {hi[0]:.3f} ({hi[1]}); allowed spread {tolerance:g}px.')
        return [round(lo[0], 3), round(hi[0], 3)]

    for index, sample in enumerate(data['samples']):
        label = f'sample[{index}] {sample.get("route", "?")} {sample.get("device", "?")} {sample.get("view", "?")}' if isinstance(sample, dict) else f'sample[{index}]'
        try:
            if sample['route'] not in routes:
                warnings.append(f'{label}: excluded from the image-header gate; requires its own smoke evidence.')
                continue
            vp, doc, hero, title = (sample[k] for k in ('viewport', 'document', 'hero', 'title'))
            assert sample['device'] in available_viewports, 'device must match a required_viewports name'
            assert sample['view'] in ('default', 'grid', 'list'), 'view must be default, grid or list'
            numbers = [vp['width'], vp['height'], sample['scrollY'], sample['chromeBottom'], doc['clientWidth'], doc['scrollWidth']]
            numbers += [box[k] for box in (hero, title) for k in ('x', 'y', 'width', 'height')]
            numbers += [title[k] for k in ('fontSize', 'lineHeight', 'letterSpacing')]
            assert isinstance(hero['radius'], list) and len(hero['radius']) == 4, 'hero.radius needs four corners'
            numbers += hero['radius']
            assert all(numeric(n) for n in numbers), 'all geometry and CSS lengths must be finite numbers'
            assert isinstance(title['fontFamily'], str) and title['fontFamily'].strip(), 'fontFamily is required'
            assert str(title['fontWeight']).strip(), 'fontWeight is required'
            assert all(vp[k] > 0 for k in ('width', 'height')), 'viewport dimensions must be positive'
            assert all(box[k] > 0 for box in (hero, title) for k in ('width', 'height')), 'hero and title must have positive rendered dimensions'
            assert title['fontSize'] > 0 and title['lineHeight'] > 0, 'title font metrics must be positive'
            assert doc['clientWidth'] > 0 and doc['scrollWidth'] > 0, 'document dimensions must be positive'
            assert all(n >= 0 for n in hero['radius']), 'corner radii must be nonnegative'
        except (KeyError, TypeError, AssertionError) as exc:
            errors.append(f'{label}: invalid capture: {exc}')
            continue
        check(abs(sample['scrollY']) <= geom, f'{label}: capture is scrolled {sample["scrollY"]}px; capture at the document top.')
        check(sample['chromeBottom'] >= 0, f'{label}: chromeBottom must be nonnegative.')
        check(doc['clientWidth'] <= vp['width'] + geom, f'{label}: document clientWidth exceeds the captured viewport width.')
        check(doc['scrollWidth'] <= doc['clientWidth'] + overflow, f'{label}: document has {doc["scrollWidth"] - doc["clientWidth"]:.3f}px horizontal overflow.')
        check(hero['x'] >= -geom and hero['x'] + hero['width'] <= doc['clientWidth'] + geom, f'{label}: hero extends outside the document width.')
        check(hero['y'] >= sample['chromeBottom'] - geom, f'{label}: hero overlaps the chosen chrome landmark.')
        for edge, actual, limit in (
            ('left', title['x'], hero['x']),
            ('top', title['y'], hero['y']),
            ('right', hero['x'] + hero['width'], title['x'] + title['width']),
            ('bottom', hero['y'] + hero['height'], title['y'] + title['height']),
        ):
            check(actual + geom >= limit, f'{label}: title exceeds hero {edge} boundary.')
        if 'contentBounds' in title:
            bounds = title['contentBounds']
            try:
                assert all(numeric(bounds[k]) for k in ('x', 'y', 'width', 'height'))
                check(bounds['x'] >= hero['x'] - geom and bounds['y'] >= hero['y'] - geom and bounds['x'] + bounds['width'] <= hero['x'] + hero['width'] + geom and bounds['y'] + bounds['height'] <= hero['y'] + hero['height'] + geom, f'{label}: rendered title text extends outside the hero.')
            except (KeyError, TypeError, AssertionError):
                errors.append(f'{label}: title.contentBounds is invalid.')
        if title.get('overflow') is True:
            errors.append(f'{label}: capture reports title content overflow.')
        if sample['view'] in ('grid', 'list') and 'controlPressed' in sample:
            check(sample['controlPressed'] == 'true', f'{label}: captured {sample["view"]} control is not aria-pressed="true".')
        groups[(sample['device'], vp['width'], vp['height'])].append(sample)

    for device, expected in required.items():
        matches = [key for key in groups if key[0] == device and ('width' not in expected or key[1] == expected['width']) and ('height' not in expected or key[2] == expected['height'])]
        check(bool(matches), f'Missing required {device} viewport' + (f' {expected["width"]}px.' if 'width' in expected else '.'))

    for (device, width, height), samples in sorted(groups.items()):
        group_label = f'{device} {width:g}×{height:g}'
        by_route = defaultdict(list)
        for sample in samples:
            by_route[sample['route']].append(sample)
        for route, spec in routes.items():
            views = {s['view'] for s in by_route[route]}
            wanted = spec.get('automated_metric_states')
            if wanted is None:
                wanted = ['grid', 'list'] if {'grid', 'list'} <= set(spec.get('states', [])) else ['default']
            check(set(wanted) <= views, f'{group_label} {route}: missing required views {sorted(set(wanted) - views)}.')
        ranges = {}
        for field in ('x', 'width', 'height'):
            ranges[f'hero.{field}'] = compare(samples, f'{group_label} hero.{field}', lambda s, k=field: s['hero'][k], geom)
        ranges['gapAfterChrome'] = compare(samples, f'{group_label} chrome-to-hero gap', lambda s: s['hero']['y'] - s['chromeBottom'], geom)
        ranges['titleLeftInset'] = compare(samples, f'{group_label} title left inset', lambda s: s['title']['x'] - s['hero']['x'], geom)
        for corner in range(4):
            ranges[f'radius[{corner}]'] = compare(samples, f'{group_label} radius corner {corner}', lambda s, k=corner: s['hero']['radius'][k], geom)
        for field in ('fontSize', 'lineHeight', 'letterSpacing'):
            ranges[f'title.{field}'] = compare(samples, f'{group_label} title.{field}', lambda s, k=field: s['title'][k], typography)
        check(len({family(s['title']['fontFamily']) for s in samples}) == 1, f'{group_label}: title font families differ across routes.')
        check(len({str(s['title']['fontWeight']) for s in samples}) == 1, f'{group_label}: title font weights differ across routes.')
        for box, fields in (('globalHeader', ('x', 'y', 'width', 'height')), ('content', ('x', 'width'))):
            if all(isinstance(s.get(box), dict) and all(numeric(s[box].get(k)) for k in fields) for s in samples):
                for field in fields:
                    ranges[f'{box}.{field}'] = compare(samples, f'{group_label} {box}.{field}', lambda s, b=box, k=field: s[b][k], geom)
            else:
                warnings.append(f'{group_label}: complete {box} measurements were not supplied; shell parity not checked for that element.')
        for route, captures in by_route.items():
            if not {'grid', 'list'} <= {s['view'] for s in captures}:
                continue
            for box in ('hero', 'title'):
                for field in ('x', 'y', 'width', 'height'):
                    compare(captures, f'{group_label} {route} grid/list {box}.{field}', lambda s, b=box, k=field: s[b][k], geom)
            compare(captures, f'{group_label} {route} grid/list document width', lambda s: s['document']['clientWidth'], geom)
            compare(captures, f'{group_label} {route} grid/list chrome bottom', lambda s: s['chromeBottom'], geom)
        summaries.append({'device': device, 'viewport': {'width': width, 'height': height}, 'samples': len(samples), 'routes': sum(bool(v) for v in by_route.values()), 'ranges': ranges})
    return {'schemaVersion': 1, 'issue': contract.get('issue'), 'environment': environment, 'requiredViewportGroups': list(required), 'ok': not errors, 'sampleCount': len(data['samples']), 'errors': errors, 'warnings': warnings, 'groups': summaries, 'scope': 'Numerical image-header gate for the named environment and captured viewport groups only; manual smoke, exception-page visuals and other publishing checks remain separate.'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('metrics', type=Path, help='JSON browser measurements using schemaVersion 1')
    parser.add_argument('--contract', type=Path, default=Path(__file__).with_name('header-consistency-contract.json'))
    parser.add_argument('--report', type=Path, help='Write the complete validation report as JSON')
    parser.add_argument('--environment', help='Explicit environment; must match the input environment if it is already supplied')
    args = parser.parse_args()
    try:
        data = json.loads(args.metrics.read_text())
        if args.environment:
            if 'environment' in data and data['environment'] != args.environment:
                raise ValueError('Input environment disagrees with --environment; do not relabel evidence.')
            data['environment'] = args.environment
        result = validate(data, json.loads(args.contract.read_text()))
    except (OSError, ValueError, KeyError, TypeError) as exc:
        print(f'INVALID INPUT: {exc}', file=sys.stderr)
        return 2
    if args.report:
        args.report.write_text(json.dumps(result, indent=2) + '\n')
    print(('PASS' if result['ok'] else 'FAIL') + f': {result.get("sampleCount", 0)} captures; {len(result["groups"])} matched viewport groups.')
    for error in result['errors']:
        print('ERROR: ' + error)
    for warning in result['warnings']:
        print('NOTE: ' + warning)
    print(result.get('scope', 'Input did not satisfy the metrics schema.'))
    return 0 if result['ok'] else 1


if __name__ == '__main__':
    sys.exit(main())
