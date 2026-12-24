import json,re,collections,unicodedata
KAT=['Bodenfeuchte','Salzgehalt und Ozean','Meereis','Schnee, Frost und Landeis','Vegetation','Dürre, Hydrologie und Landwirtschaft','Instrument und Messtechnik','VTEC und Ionosphäre','Solarer Fluss und Sonneneffekte','Sonstiges']
def n(s): return unicodedata.normalize('NFKD',s).lower().replace('‐','-').replace('–','-').replace('‑','-')
# Reihenfolge = Vorrang; gewertet wird nur der Titel (der Export enthält keine Abstracts)
RG=[(2,r'sea[- ]?ice|ice thickness|thin ice|arctic ice|ice concentration|ice (edge|cover|extent|drift|age|volume|draft)|polynya|lead fraction|ice-ocean|icepack|pack ice|\bmarginal ice|pan-arctic ice|ice development|level ice|fast ice|cryosat|ice-covered (sea|ocean)|sit\b|iceberg|\bseasonal ice|first-year ice'),
(3,r'freez|froz|thaw|permafrost|snow|ice sheet|antarctic(a)? (plateau|ice)|dome.?c\b|greenland|firn|ice shel|glaci|subglacial|geothermal heat|\bice temperature|ice stream|lake ice|east antarctic|antarctic|concordia|tundra|melt'),
(1,r'salin|\bsss\b|ocean|\bsea\b|sea surface|seawater|marine|plume|\bwinds?\b|hurricane|cyclone|typhoon|storm|mediterran.*(sea|eddy|water)|gulf|eddies|eddy|upwelling|atlantic|pacific|barrier layer|coastal|foam|rossby|el ni[nñ]o|la ni[nñ]a|aquarius(?!.*soil)|carbon dioxide|\bco2\b|alkalinity|phytoplankton|chlorophyll|argo\b|salty|ocean currents?|surface currents?|\bestuar|river discharge|amazon river|density-compens|water mass|freshwater|fresh(er|ening) '),
(5,r'drought|flood|runoff|streamflow|discharge|\brain|precipitation|irrigat|crop|yield|agricult|evapotransp|evaporation|hydrolog|water (balance|storage|cycle|resource|budget)|groundwater|landslide|locust|\bfire|wildfire|basin|watershed|catchment|root.?zone|heat ?wave|dust|weather|forecast|land surface model|\bnwp\b|wetland|inundation|food|pest'),
(4,r'vegetation|\bvod\b|optical depth|biomass|forest|canopy|canopies|\blai\b|leaf|phenolog|carbon|tree|grass(land)?s?\b|litter|photosynth|gross primary|plant|ndvi|savanna|woody|shrub'),
(6,r'calibrat|interferomet|\brfi\b|radio.?frequency interference|interference|antenna|aperture|image reconstruction|reconstruction|\bmiras\b|receiver|instrument|sun\b|solar|galactic|galaxy|faraday|ionospher|polarimet|correlat(or|ion)|radiometer|visibilit|mission|synthesis|payload|array|bias mitigation|noise|super-?resolution|spatial resolution|stability|validation of brightness|brightness temperature|l1c|angular|demonstrat|satellite|imaging|gnss|reflectom|radiometry|electron content'),
]
def kat(t):
    t=n(t)
    t=re.sub(r"soil moisture (and|&) ocean salinity|soil moisture ocean salinity|ocean salinity and soil moisture",'smos',t);t=re.sub(r'soil moisture active[ /,-]*(and )?passive','smap',t);t=t.replace('nonfrozen','').replace('non-frozen','')
    if re.search(r'\bvtec\b|\btec\b|electron content|ionospher|plasmaspher|faraday rotation',t) and not re.search(r'ice.?sheet',t):return 7
    if re.search(r'solar.{0,12}(flux|radio|burst|flare|activity|observation|radiation.{0,12}seen)|space weather|\bsun\b(?!-induced)|sun-?glint|f10\.7',t):return 8
    if re.search(r'electroacoustic|light-emitting|ontology-based',t):return 9
    if re.search(r'soil salin|salini[sz]ation|saline soil',t) and not re.search(r'sea surface',t):return 0
    if re.search(r'vegetation',t) and re.search('aquarius',t):return 4
    boden=re.search(r'soil.{0,3}moisture|soil water|soil wetness|moisture|\bssm\b|soils?\b|smap(?!.*salin)|roughness|dielectric|emissivity|emission|\blmeb\b|l-meb|land surface',t)
    if re.search(r'salin(?!e (lake|soil))|\bsss\b',t) and not re.search(r'soil salin|salinization',t): 
        return 2 if re.search(r'sea ice',t) and not re.search('sea surface salin',t) else 1
    if re.search(RG[0][1],t):return 2
    if re.search(RG[1][1],t):return 3
    sm=re.search(r'soil.{0,3}moisture|soil water|soil wetness|\bssm\b',t)
    if not sm and re.search(RG[2][1],t) and not re.search(r'windsat|wind farm|window',t):return 1
    if sm:
        # Bodenfeuchte als Mittel zum Zweck -> Anwendung
        if re.search(r'drought|flood|runoff|streamflow|rainfall (estim|correct|product|accum)|precipitation|irrigat|crop|yield|agricultur|evapotransp|landslide|locust|\bfires?\b|wildfire|hydrolog|groundwater|water balance|forecast|discharge|heat ?wave|dust',t): return 5
        if re.search(r'(vod\b|vegetation optical depth|biomass|carbon)',t) and not re.search(r'^(soil moisture|smos soil)',t): return 4
        if re.search(r'radio.?frequency interference|\brfi\b',t): return 6
        return 0
    if re.search(RG[4][1],t) and not re.search(r'emissivity|emission|roughness|irrig|crop|drought|burn',t):return 4
    if re.search(RG[3][1],t) and not re.search('reconstruction|interferom',t) and not(re.search('brightness',t) and not re.search('drought|flood|hydrolog|runoff|river|groundwater|streamflow',t)):return 5
    if re.search(r'calibrat|interferomet|\brfi\b|interference|antenna|aperture|reconstruction|\bmiras\b|receiver|visibilit|faraday|ionospher|galactic|\barray',t):return 6
    if boden:return 0
    if re.search(RG[4][1],t):return 4
    if re.search(RG[5][1],t):return 6
    if re.search(r'apodi[sz]ation|\brfis?\b|\bl1a\b|level 1c|fibre-optic|flat target|quantum|resolution|15-km|trihex|operations|errors? at',t):return 6
    if re.search('aquifer|river',t):return 5
    if re.search(r'downscal|assimilat|heterogeneity|land parameter|elbara|topograph|passes over|geos-5|cosmos',t):return 0
    return 9
if __name__=='__main__':
    P=json.load(open('../site/paper.json'))
    G=collections.defaultdict(list)
    for p in P:G[kat(p[1])].append(p[1])
    print({KAT[k]:len(v) for k,v in sorted(G.items())})
    import random;random.seed(4)
    print('\nREST');[print('-',t[:150]) for t in G[9]]
    for k in range(9):
        print('\n##',KAT[k]);[print('-',t[:125]) for t in random.sample(G[k],min(38 if k in(1,3,4,5,6,7,8) else 22,len(G[k])))]
