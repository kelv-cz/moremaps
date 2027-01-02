#!/usr/bin/env python3
"""Spaceports: every place from which a rocket left for orbit, and its pads.

Source: GCAT, General Catalog of Artificial Space Objects, J. McDowell,
https://planet4589.org/space/gcat (CC BY). Counted are all attempts to reach orbit or
deep space, also the failed ones; explosions on the pad before the launch are left out.
GCAT lists a place again under each new name; SITES joins them.

Usage: build_spaceports.py [folder with sites.tsv, lp.tsv, launch.tsv, launchlog.tsv]
Output: data/spaceports.json
"""
import collections, json, pathlib, re, sys, urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
BASE = 'https://planet4589.org/space/gcat/tsv/'
# id: GCAT codes, name, ISO country, kind (g ground, s sea, a aircraft), Wikipedia, famous launches.
SITES = {
 'baikonur': ('NIIP-5 GIK-5', 'Baikonur', 'KZ', 'g', 'Baikonur_Cosmodrome', {
  '1957 ALP': ('Sputnik 1, the first satellite', 'Sputnik 1, první družice'), '1961 MU': ('Yuri Gagarin, the first human in space', 'Jurij Gagarin, první člověk ve vesmíru'),
  '1963-023': ('Valentina Tereshkova, the first woman in space', 'Valentina Těreškovová, první žena ve vesmíru'), '1978-023': ('Vladimír Remek, the first Czechoslovak in space', 'Vladimír Remek, první Čechoslovák ve vesmíru'),
  '1998-067': ('Zarya, the first part of the ISS', 'Zarja, první díl stanice ISS')}),
 'plesetsk': ('NIIP-53 GIK-1 GNIIPV GNIIP', 'Plesetsk', 'RU', 'g', 'Plesetsk_Cosmodrome', {}),
 'vostochny': ('VOST GIK-2', 'Vostochny (Svobodny)', 'RU', 'g', 'Vostochny_Cosmodrome', {'2023-118': ('Luna 25', 'Luna 25')}),
 'kapustin-yar': ('GTsP-4 GTsMP-4', 'Kapustin Yar', 'RU', 'g', 'Kapustin_Yar', {'1975-033': ("Aryabhata, India's first satellite", 'Árjabhata, první indická družice')}),
 'yasny': ('YAS', 'Yasny (Dombarovsky)', 'RU', 'g', 'Dombarovsky_Air_Base', {}),
 'barents-sea': ('BLA', 'Barents Sea', 'RU', 's', 'Shtil%27', {'1998-042': ('Tubsat-N, the first satellite launched from a submarine', 'Tubsat-N, první družice vypuštěná z ponorky')}),
 'canaveral': ('CC SPFL SPFLA', 'Cape Canaveral', 'US', 'g', 'Cape_Canaveral_Space_Force_Station', {
  '1958 ALP': ('Explorer 1, the first American satellite', 'Explorer 1, první americká družice'), '1962 GAM': ('John Glenn, the first American in orbit', 'John Glenn, první Američan na oběžné dráze'),
  '1977-084': ('Voyager 1, the most distant spacecraft', 'Voyager 1, nejvzdálenější sonda'), '2011-070': ('Curiosity rover to Mars', 'Vozítko Curiosity k Marsu')}),
 'kennedy': ('KSC', 'Kennedy Space Center', 'US', 'g', 'Kennedy_Space_Center', {
  '1969-059': ('Apollo 11, the first landing on the Moon', 'Apollo 11, první přistání na Měsíci'), '1981-034': ('Columbia, the first Space Shuttle flight', 'Columbia, první let raketoplánu'),
  '1990-037': ('Hubble Space Telescope', 'Hubbleův dalekohled')}),
 'vandenberg': ('VS V VSFBS VSFB PA', 'Vandenberg', 'US', 'g', 'Vandenberg_Space_Force_Base', {'1972-058': ('Landsat 1', 'Landsat 1')}),
 'starbase': ('STB', 'Starbase', 'US', 'g', 'SpaceX_Starbase', {}),
 'wallops': ('WI WIMB MARS', 'Wallops Island', 'US', 'g', 'Wallops_Flight_Facility', {'2013-047': ('LADEE to the Moon', 'LADEE k Měsíci')}),
 'kodiak': ('PSCA KLC', 'Kodiak', 'US', 'g', 'Pacific_Spaceport_Complex_%E2%80%93_Alaska', {}),
 'kauai': ('KAU', 'Kauai (Barking Sands)', 'US', 'g', 'Pacific_Missile_Range_Facility', {}),
 'kwajalein': ('KMR', 'Kwajalein (Omelek)', 'MH', 'g', 'Omelek_Island', {'2008-048': ('Falcon 1, the first private liquid-fuelled rocket in orbit', 'Falcon 1, první soukromá raketa na kapalné palivo na oběžné dráze')}),
 'china-lake': ('NOTS', 'China Lake', 'US', 'a', 'NOTS-EV-1_Pilot', {}),
 'edwards': ('EAFB', 'Edwards', 'US', 'a', 'Edwards_Air_Force_Base', {'1990-028': ('Pegasus, the first satellite launched from an aircraft', 'Pegasus, první družice vypuštěná z letadla')}),
 'mojave': ('MHV', 'Mojave', 'US', 'a', 'Mojave_Air_and_Space_Port', {}),
 'kourou': ('CSG', 'Kourou', 'GF', 'g', 'Guiana_Space_Centre', {'1979-104': ('The first Ariane', 'První Ariane'), '2004-006': ('Rosetta to a comet', 'Rosetta ke kometě'), '2021-130': ('James Webb Space Telescope', 'Dalekohled Jamese Webba')}),
 'jiuquan': ('JQ', 'Jiuquan', 'CN', 'g', 'Jiuquan_Satellite_Launch_Center', {'1970-034': ("Dong Fang Hong 1, China's first satellite", 'Tung-fang-chung 1, první čínská družice'), '2003-045': ('Yang Liwei, the first Chinese in space', 'Jang Li-wej, první Číňan ve vesmíru')}),
 'xichang': ('XSC', 'Xichang', 'CN', 'g', 'Xichang_Satellite_Launch_Center', {'2013-070': ("Chang'e 3, China's first Moon landing", 'Čchang-e 3, první čínské přistání na Měsíci'), '2018-103': ("Chang'e 4, the first landing on the far side of the Moon", 'Čchang-e 4, první přistání na odvrácené straně Měsíce')}),
 'taiyuan': ('TYSC TYSC?', 'Taiyuan', 'CN', 'g', 'Taiyuan_Satellite_Launch_Center', {}),
 'wenchang': ('WEN', 'Wenchang', 'CN', 'g', 'Wenchang_Space_Launch_Site', {'2020-049': ('Tianwen-1 to Mars', 'Tchien-wen 1 k Marsu'), '2021-035': ('Tianhe, the first part of the Tiangong station', 'Tchien-che, první díl stanice Tchien-kung')}),
 'hainan-commercial': ('HCSLS', 'Hainan Commercial', 'CN', 'g', 'Hainan_Commercial_Spacecraft_Launch_Site', {}),
 'yellow-sea': ('HHAI', 'Yellow Sea', 'CN', 's', 'Oriental_Spaceport', {}),
 'yangjiang': ('YJ', 'South China Sea (Yangjiang)', 'CN', 's', '', {}),
 'east-china-sea': ('ECS', 'East China Sea', 'CN', 's', '', {}),
 'sriharikota': ('SHAR SDSC', 'Sriharikota', 'IN', 'g', 'Satish_Dhawan_Space_Centre', {'1980-062': ("Rohini, the first satellite on India's own rocket", 'Róhiní, první družice na indické raketě'), '2013-060': ('Mangalyaan to Mars', 'Mangalján k Marsu'), '2023-098': ('Chandrayaan-3, landing near the south pole of the Moon', 'Čandraján 3, přistání u jižního pólu Měsíce')}),
 'tanegashima': ('TNSC', 'Tanegashima', 'JP', 'g', 'Tanegashima_Space_Center', {'2014-076': ('Hayabusa2 to the asteroid Ryugu', 'Hajabusa 2 k planetce Ryugu')}),
 'uchinoura': ('KASC USC', 'Uchinoura', 'JP', 'g', 'Uchinoura_Space_Center', {'1970-011': ("Ohsumi, Japan's first satellite", 'Ósumi, první japonská družice'), '2003-019': ('Hayabusa, the first samples from an asteroid', 'Hajabusa, první vzorky z planetky')}),
 'kii': ('KII', 'Spaceport Kii', 'JP', 'g', 'Spaceport_Kii', {}),
 'naro': ('NARO', 'Naro', 'KR', 'g', 'Naro_Space_Center', {}),
 'jeju': ('JEJU', 'Jeju', 'KR', 's', '', {}),
 'sohae': ('SOHAE', 'Sohae', 'KP', 'g', 'Sohae_Satellite_Launching_Station', {}),
 'tonghae': ('TONGH', 'Tonghae', 'KP', 'g', 'Tonghae_Satellite_Launching_Ground', {}),
 'semnan': ('SEM', 'Semnan', 'IR', 'g', 'Semnan_Space_Center', {'2009-004': ("Omid, the first satellite on Iran's own rocket", 'Omid, první družice na íránské raketě')}),
 'shahroud': ('SHAHR', 'Shahroud', 'IR', 'g', 'Shahroud_Space_Center', {}),
 'palmachim': ('PALB', 'Palmachim', 'IL', 'g', 'Palmachim_Airbase', {'1988-087': ("Ofeq 1, Israel's first satellite", 'Ofek 1, první izraelská družice')}),
 'mahia': ('MAHIA', 'Māhia', 'NZ', 'g', 'Rocket_Lab_Launch_Complex_1', {'2022-070': ('CAPSTONE to the Moon', 'CAPSTONE k Měsíci')}),
 'woomera': ('WOO', 'Woomera', 'AU', 'g', 'RAAF_Woomera_Range_Complex', {'1967-118': ("WRESAT, Australia's first satellite", 'WRESAT, první australská družice'), '1971-093': ('Prospero, the only satellite on a British rocket', 'Prospero, jediná družice na britské raketě')}),
 'bowen': ('BOWEN', 'Bowen', 'AU', 'g', 'Bowen_Orbital_Spaceport', {}),
 'kiritimati': ('KLA', 'Sea Launch (Pacific)', '', 's', 'Sea_Launch', {}),
 'san-marco': ('SMLC', 'San Marco platform', 'KE', 's', 'Broglio_Space_Center', {'1970-107': ('Uhuru, the first X-ray observatory', 'Uhuru, první rentgenová observatoř')}),
 'hammaguir': ('HMG', 'Hammaguir', 'DZ', 'g', 'Hammaguir', {'1965-096': ("Astérix, France's first satellite", 'Astérix, první francouzská družice')}),
 'alcantara': ('ALCA', 'Alcântara', 'BR', 'g', 'Alc%C3%A2ntara_Launch_Center', {}),
 'andoya': ('AND', 'Andøya', 'NO', 'g', 'And%C3%B8ya_Space', {}),
 'gando': ('GANC', 'Gran Canaria', 'ES', 'a', 'Gran_Canaria_Airport', {}),
 'newquay': ('NEWQ', 'Newquay (Cornwall)', 'GB', 'a', 'Spaceport_Cornwall', {}),
}
# Catalogue names of rockets to the usual ones, upper stages and small variants together.
ROCKETS = [(re.compile(a), b) for a, b in [
 (r'N-1 11A52', 'N1'), (r'N-1', 'N-I'), (r'N-2', 'N-II'), (r'H-1', 'H-I'), (r'Sputnik.*', 'Sputnik'), (r'Vostok.*', 'Vostok'), (r'Voskhod.*', 'Voskhod'), (r'Molniya.*', 'Molniya'), (r'Soyuz-2.*|Soyuz-ST.*', 'Soyuz-2'), (r'Soyuz-U.*', 'Soyuz-U'), (r'Soyuz-FG.*', 'Soyuz-FG'), (r'Soyuz.*', 'Soyuz'),
 (r'Kosmos 11K65.*|Kosmos-3M.*', 'Kosmos-3M'), (r'Kosmos 1?1?[K6]?6?3.*', 'Kosmos-2'), (r'Proton-M.*', 'Proton-M'), (r'Proton.*', 'Proton-K'), (r'Zenit-3.*', 'Zenit-3'), (r'Zenit.*', 'Zenit-2'), (r'Tsiklon-2.*', 'Tsiklon-2'),
 (r'(?:Chang Zheng|CZ-?) ?(\d+[A-Z]?).*', r'Long March \1'), (r'Kuaizhou-1.*', 'Kuaizhou-1'), (r'Gushenxing.*', 'Ceres-1'), (r'Lijian.?(\d).*', r'Kinetica-\1'), (r'Zhuque-(\d).*', r'Zhuque-\1'), (r'Jielong.?(\d).*', r'Smart Dragon-\1'), (r'Shuang Quxian.*', 'Hyperbola-1'), (r'Yinli.*', 'Gravity-1'), (r'Feng Bao.*', 'Feng Bao 1'),
 (r'Ariane (\d).*', r'Ariane \1'), (r'Vega C.*', 'Vega C'), (r'Vega.*', 'Vega'), (r'Diamant.*', 'Diamant'), (r'Thor-? ?Delta.*', 'Delta'), (r'Thor.*', 'Thor'),
 (r'Delta [67]\d\d\d.*', 'Delta II'), (r'Delta 8\d\d\d.*', 'Delta III'), (r'Delta 4.*', 'Delta IV'), (r'Delta.*', 'Delta'), (r'Atlas V.*', 'Atlas V'), (r'Atlas.*', 'Atlas'), (r'Titan.*', 'Titan'), (r'Scout.*', 'Scout'), (r'Saturn V.*', 'Saturn V'), (r'Saturn I.*', 'Saturn I'), (r'Uprated Saturn.*', 'Saturn I'),
 (r'Angara A5.*', 'Angara A5'), (r'Start.*', 'Start-1'), (r'UR-500.*', 'Proton'), (r'Energiya.*', 'Energia'), (r'Taurus.*|Minotaur-C.*', 'Taurus'), (r'Astra.*', 'Astra'), (r'Shtil.*', 'Shtil'), (r'NK Kerolox.*', 'Unnamed rocket'), (r'Pegasus.*', 'Pegasus'), (r'Minotaur (\w+).*', r'Minotaur \1'), (r'Antares.*', 'Antares'), (r'Falcon 9.*', 'Falcon 9'), (r'Falcon Heavy.*', 'Falcon Heavy'), (r'Starship.*', 'Starship'), (r'Vulcan.*', 'Vulcan'), (r'New Glenn.*', 'New Glenn'), (r'Firefly.*', 'Firefly Alpha'), (r'Electron.*', 'Electron'), (r'Athena.*|LLV.*|LMLV.*', 'Athena'), (r'Conestoga.*', 'Conestoga'),
 (r'PSLV.*', 'PSLV'), (r'GSLV Mk ?(III|3).*|LVM3.*', 'LVM3'), (r'GSLV.*', 'GSLV'), (r'H-IIA.*', 'H-IIA'), (r'H-IIB.*', 'H-IIB'), (r'H-II.*', 'H-II'), (r'H-I.*', 'H-I'), (r'H3.*', 'H3'), (r'N-II.*', 'N-II'), (r'N-I.*', 'N-I'), (r'M-V.*', 'M-V'), (r'Shaviyt?t?.*', 'Shavit'), (r'Safir.*', 'Safir'), (r'Europa.*', 'Europa'),
]]
# Launching states of GCAT in ISO codes. CYM is Sea Launch under its Cayman company.
STATES = {'F': 'FR', 'J': 'JP', 'I': 'IT', 'D': 'DE', 'UK': 'GB', 'CYM': 'KY', 'I-ESA': 'ESA', 'I-ELDO': 'ELDO'}
MONTHS = ' Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')


def table(name, folder):
    path = {'launch': 'launch/', 'launchlog': 'derived/'}.get(name, 'tables/') + name + '.tsv'
    text = (folder / (name + '.tsv')).read_text('utf8') if folder else urllib.request.urlopen(BASE + path, timeout=300).read().decode('utf8')
    lines = text.splitlines()
    head = lines[0].lstrip('#').split('\t')
    return [dict(zip(head, map(str.strip, l.split('\t')))) for l in lines[1:] if not l.startswith('#')]


def rocket(name):
    for rule, text in ROCKETS:
        if rule.fullmatch(name):
            return rule.sub(text, name, count=1)
    return name


def day(text):
    m = re.match(r'(\d{4}) (\w{3}) +(\d+)', text)
    return f'{m[1]}-{MONTHS.index(m[2]):02}-{int(m[3]):02}' if m else text[:4]


def facts(launches):
    years = collections.Counter(int(r['Launch_Date'][:4]) for r in launches)
    first = min(years)
    good = sum(r['LaunchCode'][1] == 'S' for r in launches)
    return {'n': len(launches), 'ok': good, 'from': first, 'years': [years[y] for y in range(first, max(years) + 1)],
            'first': day(launches[0]['Launch_Date']), 'last': day(launches[-1]['Launch_Date']), 'lastRocket': rocket(launches[-1]['LV_Type']),
            'by': collections.Counter(STATES.get(r['state'], r['state']) for r in launches).most_common(),
            'rockets': collections.Counter(rocket(r['LV_Type']) for r in launches).most_common()}


def tidy(r):
    return re.sub(r'\s+', ' ', r['Launch_Tag'])


def star(tag, r, famous):
    return [day(r['Launch_Date']), rocket(r['LV_Type']), *famous[tag]]


def main():
    folder = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
    sites = {s['Site']: s for s in table('sites', folder)}
    points = {(p['Site'], p['Code']): p for p in table('lp', folder)}
    # Pad 1 has a typing error in its latitude; the site itself stands on the same pad.
    if points['HCSLS', 'LC1']['Latitude'] == '19.5685':
        points['HCSLS', 'LC1']['Latitude'] = sites['HCSLS']['Latitude']
    launches = [r for r in table('launch', folder) if re.match(r'[OD][SF]', r['LaunchCode'])]
    owner = {r['Launch_Tag']: r['LVState'] for r in table('launchlog', folder)}
    for r in launches:
        r['state'] = owner[r['Launch_Tag']]
    launches.sort(key=lambda r: day(r['Launch_Date']))
    known = {code for s in SITES.values() for code in s[0].split()}
    lost = {r['Launch_Site'] for r in launches} - known
    if lost:
        sys.exit(f'New launch sites, add them to SITES: {lost}')
    out = []
    for key, (codes, name, country, kind, wiki, famous) in SITES.items():
        codes = codes.split()
        mine = [r for r in launches if r['Launch_Site'] in codes]
        places = collections.defaultdict(list)
        for r in mine:
            code = r['Launch_Pad'].rstrip('? ')
            p = next((points[s, code] for s in codes if (s, code) in points), None)
            if p and p['Latitude'] not in ('', '-'):
                places[round(float(p['Longitude']), 4), round(float(p['Latitude']), 4)].append((code, float(p['Error'] or 0), r))
        pads = []
        for (lon, lat), rows in places.items():
            names = [n for n, _ in collections.Counter(code for code, _, _ in rows).most_common()]
            pads.append({'name': names[0], 'also': names[1:], 'p': [lon, lat], 'rough': int(min(e for _, e, _ in rows) >= .01), **facts([r for _, _, r in rows])})
        for p in pads:
            p['stars'] = [star(tag, r, famous) for _, _, r in places[tuple(p['p'])] for tag in [tidy(r)] if tag in famous]
        pads.sort(key=lambda p: -p['n'])
        ground = [p for p in pads if not p['name'].startswith('RW')] or pads
        # The circle stands where most rockets left.
        weight = sum(p['n'] for p in ground)
        base = sites[codes[0]]
        place = [round(sum(p['p'][i] * p['n'] for p in ground) / weight, 4) for i in (0, 1)] if weight else [float(base['Longitude']), float(base['Latitude'])]
        tags = {tidy(r): r for r in mine}
        stars = []
        for tag in famous:
            if tag not in tags:
                sys.exit(f'{key}: launch {tag} is not there')
            stars.append(star(tag, tags[tag], famous))
        out.append({'id': key, 'name': name, 'c': country, 'k': kind, 'w': wiki, 'p': place, **facts(mine), 'stars': stars, 'pads': pads if len(pads) > 1 else []})
    out.sort(key=lambda s: -s['n'])
    (ROOT / 'data/spaceports.json').write_text(json.dumps({'until': max(s['last'] for s in out), 'sites': out}, ensure_ascii=False, separators=(',', ':')), 'utf8')
    print(len(out), 'sites,', sum(s['n'] for s in out), 'launches,', sum(len(s['pads']) for s in out), 'pads, until', max(s['last'] for s in out))


if __name__ == '__main__':
    main()
