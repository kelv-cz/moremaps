"""Build data/ai-places.json: AI data centers, firms and chip makers for the layer AI.

  python scripts/build_ai_places.py SOURCE ICONS [SIMPLE_ICONS]

SOURCE: folder with data_centers.csv and data_center_timelines.csv of Epoch AI (CC BY 4.0). The workflow
  fetch-ai-data.yml (run it by hand on the branch ai-data) puts them to source-ai/ of that branch.
ICONS: icons of the npm package @lobehub/icons-static-svg (MIT), SIMPLE_ICONS: of simple-icons (CC0).
Epoch gives addresses only, so PLACES has the town or site of each data center (lat, lon).
A new data center without a place stops the script.
"""
import csv, datetime, json, os, sys
SOURCE, ICONS = sys.argv[1:3]; SIMPLE = sys.argv[3] if len(sys.argv) > 3 else ''
TODAY = datetime.date.today().isoformat()
PLACES = {
'Colossus 2': (35.06, -90.04), 'OpenAI Stargate Abilene': (32.50, -99.79), 'Meta Prometheus': (40.07, -82.75), 'Anthropic-Amazon New Carlisle': (41.69, -86.46),
'Microsoft Fairwater Atlanta': (33.43, -84.52), 'Google Pryor (North)': (36.24, -95.33), 'DayOne Nusajaya': (1.40, 103.60), 'QTS Cedar Rapids': (41.91, -91.75),
'DayOne Kempas': (1.55, 103.71), 'Microsoft Fairwater Wisconsin': (42.67, -87.90), 'Google Fort Wayne': (41.01, -85.07), 'Google Columbus': (39.86, -83.00),
'Google New Albany': (40.06, -82.76), 'Google Cedar Rapids': (41.92, -91.72), 'CoreWeave Ellendale ND': (46.00, -98.57), 'Anthropic Lake Mariner': (43.36, -78.61),
'Google Mesa': (33.35, -111.67), 'Google Red Oak': (32.52, -96.80), 'Colossus 1': (35.06, -90.16), 'Microsoft Narvik Norway': (68.44, 17.43),
'Google Council Bluffs (East)': (41.22, -95.80), 'CoreWeave Denton TX': (33.22, -97.22), 'QTS Richmond 1': (37.51, -77.28), 'Anthropic Abernathy': (33.83, -101.84),
'Anthropic Barber Lake': (32.39, -100.86), 'QTS Eagle Mountain': (40.29, -112.01), 'Bridge Data Centres MY06': (1.71, 103.53), 'Meta Rosemount': (44.73, -93.07),
'Amazon Madison Mega Site': (32.57, -90.07), 'Google Bristow': (38.72, -77.57), 'Microsoft Goodyear': (33.42, -112.37), 'Meta Jeffersonville': (38.33, -85.68),
'Google Kansas City East': (39.15, -94.46), 'Meta Temple': (31.13, -97.38), 'AWS New Albany': (40.10, -82.72), 'Google Omaha': (41.34, -96.09),
'Google Lincoln': (40.88, -96.66), 'QTS Richmond 2': (37.505, -77.275), 'Google The Dalles': (45.63, -121.20), 'QTS Richmond 3': (37.50, -77.27),
'Meta Montgomery': (32.30, -86.33), 'Meta Kuna': (43.45, -116.28), 'Meta Cheyenne': (41.10, -104.82), 'Amazon Ridgeland': (32.43, -90.13),
'Meta Huntsville': (34.84, -86.65), 'Coreweave Helios': (33.77, -100.80), 'Microsoft Project Osmium': (41.53, -93.75), 'YTL Johor': (1.66, 103.60),
'Meta Eagle Mountain': (40.31, -112.02), 'Meta Aiken': (33.69, -81.84), 'Google Midlothian': (32.44, -97.05), 'Google Storey County': (39.54, -119.44),
'Meta Los Lunas': (34.80, -106.78), 'Google Lancaster': (39.70, -82.62), 'Meta-QTS Hillsboro 2': (45.56, -122.93), 'Google Waltham Cross': (51.69, -0.05),
'Huawei Wuhu': (31.35, 118.43), 'Google Arcola': (38.95, -77.53), 'VNET Bayin Ulanqab': (41.00, 113.13), 'Huawei Horinger': (40.52, 111.75),
'Google Papillion': (41.13, -96.14), 'Meta Gallatin': (36.38, -86.44), 'Meta Sarpy': (41.13, -96.13), 'China Unicom Hohhot': (40.60, 111.70),
'CoreWeave Muskogee OK': (35.71, -95.39), 'CoreWeave Chester VA': (37.35, -77.39), 'Oracle Batam': (1.18, 104.10), 'China Mobile Horinger': (40.50, 111.80),
'AWS Berwick': (41.09, -76.14), 'CoreWeave Marble NC': (35.17, -83.93), 'Core42 Lake Mariner': (43.355, -78.60), 'Microsoft SAT40': (29.43, -98.75),
'STACK Infrastructure NVA02': (38.75, -77.53), 'Microsoft-Nebius New Jersey': (39.43, -75.04), 'CoreWeave Norway': (58.25, 7.92), 'Nebius Mantsala': (60.63, 25.32),
'Envision Galaxy Ulanqab': (40.97, 113.10), 'Southgate Melbourne': (-37.83, 144.97), 'Stream Phoenix': (33.47, -112.36), 'Microsoft SAT14': (29.48, -98.69),
'Vantage TX1': (29.42, -98.77), 'Mistral Bruyères-le-Châtel': (48.59, 2.19), 'CoreWeave Dalton 1 & 2': (34.72, -84.95), 'Alibaba Zhangbei': (41.16, 114.71),
'Start Campus Sines Data Campus': (37.94, -8.81), 'Nscale Keflavik': (63.97, -22.56), 'xAI QTS Atlanta': (33.78, -84.42), 'Anthropic River Bend': (30.76, -91.33),
'CoreWeave Lancaster Greenfield site': (40.05, -76.26), 'Crusoe Abilene Expansion': (32.51, -99.78), 'EcoDataCenter 2': (60.50, 15.44), 'Goodnight': (35.05, -101.20),
'Meta Bowling Green': (41.45, -83.60), 'Meta Hyperion': (32.49, -91.67), 'OpenAI Stargate Lordstown': (41.17, -80.86), 'OpenAI Stargate Michigan': (42.14, -83.85),
'OpenAI Stargate Milam': (30.75, -97.00), 'OpenAI Stargate New Mexico': (31.86, -106.64), 'OpenAI Stargate Shackelford': (32.65, -99.45), 'OpenAI Stargate UAE': (24.20, 54.65),
'OpenAI Stargate Wisconsin': (43.43, -87.90), 'PORTS-Pike Technology Campus': (39.01, -83.00), 'Starbase': (25.99, -97.18)}
# id, name, lat, lon, direction of the logo (degrees, 0 = east, 90 = north), from which zoom, icon, town,
# what it makes (en, cs), names of the firm in the data of Epoch, funding in billions of dollars (data/ai-world.geojson)
FIRMS = [
('openai', 'OpenAI', 37.767, -122.388, 190, 0, 'openai', 'San Francisco', 'ChatGPT and the GPT models', 'ChatGPT a modely GPT', ['OpenAI'], 'OpenAI'),
('anthropic', 'Anthropic', 37.789, -122.396, 170, 0, 'anthropic', 'San Francisco', 'Claude models', 'Modely Claude', ['Anthropic'], 'Anthropic'),
('google', 'Google', 37.422, -122.084, 210, 0, 'google-color', 'Mountain View', 'Gemini models and its own TPU chips', 'Modely Gemini a vlastní čipy TPU', ['Google', 'Google DeepMind'], None),
('deepmind', 'Google DeepMind', 51.533, -0.126, 150, 0, 'deepmind-color', 'London', 'Research and the Gemini models, AlphaFold; part of Google', 'Výzkum a modely Gemini, AlphaFold; patří Googlu', ['Google DeepMind'], None),
('meta', 'Meta', 37.485, -122.148, 200, 0, 'meta-color', 'Menlo Park', 'Llama models and Meta AI', 'Modely Llama a Meta AI', ['Meta'], None),
('nvidia', 'NVIDIA', 37.371, -121.964, 230, 0, 'nvidia-color', 'Santa Clara', 'Designs the chips most AI runs on', 'Navrhuje čipy, na kterých běží většina AI', [], None),
('microsoft', 'Microsoft', 47.640, -122.130, 180, 0, 'microsoft-color', 'Redmond', 'Copilot and the Azure cloud', 'Copilot a cloud Azure', ['Microsoft'], None),
('amazon', 'Amazon (AWS)', 47.615, -122.338, 200, 0, 'aws-color', 'Seattle', 'AWS cloud, Trainium chips, Nova models', 'Cloud AWS, čipy Trainium, modely Nova', ['Amazon'], None),
('xai', 'xAI', 37.408, -122.146, 215, 0, 'xai', 'Palo Alto', 'Grok models; now part of SpaceX', 'Modely Grok; dnes patří pod SpaceX', ['SpaceXSI'], None),
('mistral', 'Mistral AI', 48.885, 2.317, 190, 0, 'mistral-color', 'Paris', 'Mistral models, many of them open', 'Modely Mistral, řada z nich otevřená', ['Mistral AI'], 'Mistral AI'),
('deepseek', 'DeepSeek', 30.32, 120.15, 330, 0, 'deepseek-color', 'Hangzhou', 'Open DeepSeek models', 'Otevřené modely DeepSeek', [], 'DeepSeek'),
('alibaba', 'Alibaba (Qwen)', 30.28, 120.02, 345, 0, 'qwen-color', 'Hangzhou', 'Open Qwen models and the Alibaba cloud', 'Otevřené modely Qwen a cloud Alibaba', ['Alibaba'], None),
('tencent', 'Tencent', 22.54, 113.94, 300, 0, 'tencent-color', 'Shenzhen', 'Hunyuan models', 'Modely Hunyuan', [], None),
('huawei', 'Huawei', 22.65, 114.06, 280, 0, 'huawei-color', 'Shenzhen', 'Ascend chips and Pangu models', 'Čipy Ascend a modely Pangu', ['Huawei'], None),
('bytedance', 'ByteDance', 39.98, 116.31, 60, 0, 'bytedance-color', 'Beijing', 'Doubao assistant; owner of TikTok', 'Asistent Doubao; majitel TikToku', ['ByteDance'], None),
('moonshot', 'Moonshot AI', 39.99, 116.33, 90, 0, 'moonshot', 'Beijing', 'Kimi models', 'Modely Kimi', [], 'Moonshot AI'),
('baidu', 'Baidu', 40.05, 116.30, 110, 0, 'baidu-color', 'Beijing', 'ERNIE models', 'Modely ERNIE', [], None),
('tsmc', 'TSMC', 24.774, 120.998, 340, 0, None, 'Hsinchu', '', '', None, None),
('asml', 'ASML', 51.409, 5.420, 60, 0, None, 'Veldhoven', '', '', None, None),
('hynix', 'SK hynix', 37.255, 127.485, 20, 0, None, 'Icheon', '', '', None, None),
('cohere', 'Cohere', 43.645, -79.395, 60, 0, 'cohere-color', 'Toronto', 'Command models for companies', 'Modely Command pro firmy', [], None),
('sakana', 'Sakana AI', 35.66, 139.74, 10, 0, 'sakana-color', 'Tokyo', 'Research of new ways to build models', 'Výzkum nových postupů, jak modely stavět', [], None),
('tii', 'TII', 24.43, 54.61, 300, 0, 'tii-color', 'Abu Dhabi', 'Open Falcon models', 'Otevřené modely Falcon', [], None),
('zai', 'Z.ai', 40.00, 116.32, 130, 2.6, 'zai', 'Beijing', 'GLM models (Zhipu)', 'Modely GLM (Zhipu)', [], None),
('minimax', 'MiniMax', 31.17, 121.40, 20, 2.6, 'minimax-color', 'Shanghai', 'MiniMax models, video and voice', 'Modely MiniMax, video a hlas', [], None),
('lg', 'LG AI Research', 37.56, 126.83, 60, 2.6, 'lg-color', 'Seoul', 'EXAONE models', 'Modely EXAONE', [], None),
('amd', 'AMD', 37.383, -121.970, 250, 2.6, 'simple:amd', 'Santa Clara', 'Instinct chips, the main rival of NVIDIA', 'Čipy Instinct, hlavní soupeř NVIDIE', [], None),
('perplexity', 'Perplexity', 37.79, -122.40, 150, 2.6, 'perplexity-color', 'San Francisco', 'AI search', 'Vyhledávání s AI', [], None),
('cursor', 'Cursor', 37.80, -122.41, 140, 2.6, 'cursor', 'San Francisco', 'AI for writing code', 'AI na psaní kódu', ['Cursor'], None),
('midjourney', 'Midjourney', 37.79, -122.39, 130, 2.6, 'midjourney', 'San Francisco', 'Images and video', 'Obrázky a video', [], None),
('cerebras', 'Cerebras', 37.39, -122.03, 260, 2.6, 'cerebras-color', 'Sunnyvale', 'The largest chips in the world', 'Největší čipy na světě', [], None),
('huggingface', 'Hugging Face', 40.70, -73.99, 20, 2.6, 'huggingface-color', 'New York', 'The main library of open models', 'Hlavní knihovna otevřených modelů', [], None),
('runway', 'Runway', 40.72, -74.00, 340, 2.6, 'runway', 'New York', 'Video', 'Video', [], None),
('coreweave', 'CoreWeave', 40.79, -74.32, 320, 2.6, None, 'Livingston, New Jersey', 'Rents out data centers for AI', 'Pronajímá datacentra pro AI', ['CoreWeave'], None),
('stability', 'Stability AI', 51.515, -0.20, 180, 2.6, 'stability-color', 'London', 'Stable Diffusion, open images', 'Stable Diffusion, otevřené obrázky', [], None),
('deepl', 'DeepL', 50.94, 6.96, 30, 2.6, 'simple:deepl', 'Cologne', 'Translation', 'Překladač', [], None),
('nebius', 'Nebius', 52.37, 4.90, 110, 2.6, 'nebius', 'Amsterdam', 'Data centers for AI', 'Datacentra pro AI', ['Nebius'], None),
('lovable', 'Lovable', 59.33, 18.07, 60, 2.6, 'lovable-color', 'Stockholm', 'Apps and websites from a description', 'Aplikace a weby podle popisu', [], None),
('ai21', 'AI21 Labs', 32.085, 34.782, 200, 2.6, 'ai21', 'Tel Aviv', 'Jamba models', 'Modely Jamba', [], None),
]
# id, name, lat, lon, kind, text en, text cs. Those with a name above get the badge with it.
CHIPS = [
('asml', 'ASML', 51.409, 5.420, 'tools', 'Veldhoven', 'The only maker of EUV machines. Without them nobody makes the most advanced chips.', 'Jediný výrobce strojů EUV. Bez nich nikdo neudělá nejpokročilejší čipy.'),
('zeiss', 'Zeiss SMT', 48.784, 10.105, 'tools', 'Oberkochen', 'Mirrors and lenses for the machines of ASML.', 'Zrcadla a optika pro stroje ASML.'),
('tsmc', 'TSMC', 24.774, 120.998, 'factory', 'Hsinchu', 'The largest contract chip maker. It makes the chips of NVIDIA, AMD and Google.', 'Největší výrobce čipů na zakázku. Vyrábí čipy pro NVIDII, AMD i Google.'),
('tsmc-tainan', 'TSMC Tainan', 23.118, 120.275, 'factory', 'Tainan', 'Main factories of the 5 and 3 nm chips.', 'Hlavní továrny na čipy 5 a 3 nm.'),
('tsmc-kaohsiung', 'TSMC Kaohsiung', 22.71, 120.31, 'factory', 'Kaohsiung', 'Factories of the 2 nm chips.', 'Továrny na čipy 2 nm.'),
('tsmc-arizona', 'TSMC Arizona', 33.775, -112.158, 'factory', 'Phoenix', 'The first advanced factories of TSMC in the United States.', 'První pokročilé továrny TSMC v USA.'),
('hynix', 'SK hynix', 37.255, 127.485, 'memory', 'Icheon', 'Fast HBM memory that sits beside the AI chips; the main supplier of NVIDIA.', 'Rychlé paměti HBM, které sedí vedle čipů pro AI; hlavní dodavatel NVIDIE.'),
('hynix-cheongju', 'SK hynix Cheongju', 36.64, 127.43, 'memory', 'Cheongju', 'Memory, including HBM.', 'Paměti včetně HBM.'),
('samsung', 'Samsung Pyeongtaek', 37.02, 127.05, 'memory', 'Pyeongtaek', 'One of the largest chip sites in the world: memory with HBM and contract chips.', 'Jeden z největších areálů na čipy na světě: paměti včetně HBM a čipy na zakázku.'),
('micron', 'Micron', 43.53, -116.14, 'memory', 'Boise', 'Headquarters and development of memory, including HBM.', 'Centrála a vývoj pamětí včetně HBM.'),
('micron-hiroshima', 'Micron Hiroshima', 34.42, 132.72, 'memory', 'Hiroshima', 'Memory, including HBM.', 'Paměti včetně HBM.'),
('intel-arizona', 'Intel Ocotillo', 33.235, -111.885, 'factory', 'Chandler, Arizona', 'The most advanced factories of Intel.', 'Nejpokročilejší továrny Intelu.'),
('intel-oregon', 'Intel Hillsboro', 45.543, -122.915, 'factory', 'Hillsboro, Oregon', 'Development of the new generations of Intel chips.', 'Vývoj nových generací čipů Intelu.'),
('intel-ireland', 'Intel Leixlip', 53.375, -6.52, 'factory', 'Leixlip', 'The most advanced chip factory of Intel in Europe.', 'Nejpokročilejší továrna Intelu na čipy v Evropě.'),
('smic', 'SMIC', 31.20, 121.60, 'factory', 'Shanghai', 'The largest chip maker of China.', 'Největší čínský výrobce čipů.'),
]
def table(name): return list(csv.DictReader(open(os.path.join(SOURCE, name), encoding='utf-8-sig')))
def who(text):
    out = []
    for part in text.split(','):
        name, _, sure = part.strip().partition(' #')
        if name: out.append([name.replace('SpaceXSI', 'SpaceXAI').replace('Softbank', 'SoftBank'), 0 if sure == 'confident' else 1])
    return out
growth = {}
for r in table('data_center_timelines.csv'): growth.setdefault(r['Data center'], []).append((r['Date'], float(r['Power (MW)'] or 0), float(r['H100 equivalents'] or 0), float(r['Total capital cost (2025 USD billions)'] or 0)))
sites = []
for r in table('data_centers.csv'):
    name = r['Name'].strip()
    if not name: continue
    if name not in PLACES: sys.exit('No place for ' + name)
    lat, lon = PLACES[name]; steps = sorted(growth[name]); past = [s for s in steps if s[0] <= TODAY]; now = past[-1] if past else (0, 0, 0, 0)
    years = []
    for y in range(2023, 2029):
        known = [s for s in steps if s[0] <= f'{y}-12-31']
        if known: years.append([y, round(known[-1][1])])
    while len(years) > 1 and not years[0][1] and not years[1][1]: years.pop(0)
    # Years after the last step only repeat it.
    last = max(int(s[0][:4]) for s in steps); years = [y for y in years if y[0] <= max(last, int(TODAY[:4]) - 1)]
    title = name.replace('xAI QTS', 'xAI (QTS)').replace('Coreweave', 'CoreWeave')
    sites.append(dict(id='dc-' + ''.join(c if c.isascii() and c.isalnum() else '-' for c in name.lower()).strip('-').replace('---', '-').replace('--', '-'), n=title, p=[lon, lat], c=r['Country'], mw=round(now[1]), h=round(now[2]), usd=round(now[3], 1),
        max=round(max(s[1] for s in steps)), end=max(steps, key=lambda s: s[1])[0][:4], o=who(r['Owner']), u=who(r['Users']), k=[k for k in (r['Current chip types'] or r['All chip types']).split(',') if k], y=years))
atlas = json.load(open('data/ai-world.geojson', encoding='utf-8'))['atlas']; money = {x['name']: x['funding'] for x in atlas['labs']}
icons, firms = {}, []
for id, name, lat, lon, angle, zoom, icon, town, en, cz, epoch, fund in FIRMS:
    f = dict(id=id, n=name, p=[lon, lat], a=angle, z=zoom, t=town)
    if icon:
        simple = icon.startswith('simple:'); path = os.path.join(SIMPLE if simple else ICONS, icon.replace('simple:', '') + '.svg')
        svg = open(path, encoding='utf-8').read().replace('height="1em"', 'height="64"').replace('width="1em"', 'width="64"').replace(' style="flex:none;line-height:1"', '')
        if 'width=' not in svg.split('>')[0]: svg = svg.replace('<svg', '<svg width="64" height="64"', 1)
        icons[id] = svg
    if epoch is not None: f.update(d=[en, cz], e=[e.replace('SpaceXSI', 'SpaceXAI') for e in epoch])
    if fund: f['f'] = money[fund]
    firms.append(f)
chips = [dict(id=i, n=n, p=[lon, lat], k=k, t=t, d=[en, cz]) for i, n, lat, lon, k, t, en, cz in CHIPS]
json.dump(dict(until=TODAY, funded=atlas['fundingDate'], sites=sites, firms=firms, chips=chips, icons=icons), open('data/ai-places.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(sites), 'data centers', sum(s['mw'] for s in sites), 'MW running,', sum(not s['mw'] for s in sites), 'not yet;', len(firms), 'badges,', len(chips), 'chips,', os.path.getsize('data/ai-places.json'), 'bytes')
