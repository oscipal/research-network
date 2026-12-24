import re
D='''Marine Hydrophysical Institute, Sewastopol|Marine Hydrophysical Institute, Sevastopol
Pacific Oceanological Institute, Wladiwostok|Pacific Oceanological Institute, Vladivostok
Universidade Federal do Rio Grande do Sul|Federal University of Rio Grande do Sul
Helmholtz-Zentrum Hereon, Geesthacht|Helmholtz Centre Hereon, Geesthacht
Karlsruher Institut für Technologie|Karlsruhe Institute of Technology
Universität Bremen|University of Bremen
LERMA, Observatoire de Paris|LERMA, Paris Observatory
Technische Universität Wien|TU Wien (Vienna University of Technology)
Aerospace Information Research Institute, CAS (inkl. RADI/IRSA)|Aerospace Information Research Institute, CAS (incl. RADI/IRSA)
Università di Roma Tor Vergata|University of Rome Tor Vergata
Technische Universität Berlin|Technical University of Berlin
Universität Hamburg|University of Hamburg
Ingeniería de Sistemas para la Defensa de España (ISDEFE), Madrid|ISDEFE, Madrid
Universidad Nacional de San Luis (IMASL)|National University of San Luis (IMASL)
Politecnico di Milano|Polytechnic University of Milan
Forschungszentrum Jülich|Jülich Research Centre
LOCEAN, Sorbonne Université / IPSL|LOCEAN, Sorbonne University / IPSL
Istituto per lo Studio Degli Impatti Antropici e Sostenibilità in Ambiente Marino|CNR-IAS, Institute for Anthropic Impacts and Sustainability in the Marine Environment
Universidad Nacional de Colombia|National University of Colombia
University of Newcastle, Australien|University of Newcastle, Australia
Universität Bonn|University of Bonn
Technion / Third Institute of Oceanography, Xiamen|Third Institute of Oceanography, Xiamen
Universidad Politécnica de Madrid|Technical University of Madrid
Universitat de València|University of Valencia
Universität Kopenhagen|University of Copenhagen
Universidade Federal de Pernambuco|Federal University of Pernambuco
Université du Québec à Trois-Rivières|University of Quebec at Trois-Rivières
Centre d'études nordiques / Université Laval|Centre for Northern Studies / Laval University
Université de Sherbrooke (CARTEL)|University of Sherbrooke (CARTEL)
Humboldt-Universität zu Berlin|Humboldt University of Berlin
Universidad Complutense de Madrid|Complutense University of Madrid
Université Paul Sabatier / Université de Toulouse|Paul Sabatier University / University of Toulouse
Remote Sensing and GIS Lab. Estación Biológica de Doñana-CSIC, Sevilla|Doñana Biological Station (CSIC), Seville
IFAPA. Avd. Menéndez Pidal s/n, Córdoba|IFAPA, Córdoba
Universidad de Salamanca|University of Salamanca
Universidad de Salamanca, Ávila|University of Salamanca, Ávila
Università Parthenope, Neapel|Parthenope University of Naples
Universitaria 1801, Lima|Pontifical Catholic University of Peru, Lima
Universidad de la República, Montevideo|University of the Republic, Montevideo
Institut Pierre Simon Laplace (IPSL)|Pierre Simon Laplace Institute (IPSL)
Université de Montpellier|University of Montpellier
Universidad de Buenos Aires|University of Buenos Aires
Universidad Nacional de Tres de Febrero (UNTREF), Buenos Aires|National University of Tres de Febrero (UNTREF), Buenos Aires
CONICET-Servicio Meteorológico Nacional|National Meteorological Service (CONICET), Buenos Aires
Sorbonne Université / UPMC|Sorbonne University / UPMC
Sorbonne Université / UPMC, Villefranche-sur-Mer|Sorbonne University / UPMC, Villefranche-sur-Mer
Universität Wien|University of Vienna
Universidade de Brasília|University of Brasília
Université d'Abomey-Calavi|University of Abomey-Calavi
Universidade Federal Rural de Pernambuco, Recife|Federal Rural University of Pernambuco, Recife
Université Sultan Moulay Slimane|Sultan Moulay Slimane University
Université Paris Cité, Gif-sur-Yvette|Paris Cité University, Gif-sur-Yvette
Max-Planck-Institut für Biogeochemie|Max Planck Institute for Biogeochemistry
Max-Planck-Institut für Meteorologie|Max Planck Institute for Meteorology
Friedrich-Schiller-Universität Jena|Friedrich Schiller University Jena
Universidade de Lisboa|University of Lisbon
Instituto Hidrográfico, Lisbon|Portuguese Hydrographic Institute, Lisbon
Universität der Bundeswehr, Neubiberg|Bundeswehr University Munich, Neubiberg
MétéoSuisse, Payerne|MeteoSwiss, Payerne
MeteoSchweiz|MeteoSwiss
Universitat Politècnica de València|Polytechnic University of Valencia
Universidad de Concepción|University of Concepción
Universität Tübingen|University of Tübingen
SENER TAFS S.A.U. Parc de l’ Alba, Cerdanyola del Vallès|SENER TAFS, Cerdanyola del Vallès
Christian-Albrechts-Universitüt zu Kiel|Kiel University
Universidad de Alcalá|University of Alcalá
Centre National de Recherche Scientifique, Paris|National Centre for Scientific Research (CNRS), Paris
Universitat Jaume I, Castelló de la Plana|Jaume I University, Castelló de la Plana
Universidad Nacional Autónoma de México, Mexico City|National Autonomous University of Mexico, Mexico City
Universitat Autònoma de Barcelona|Autonomous University of Barcelona
Angewandte Wissenschaft Software und Technologie (AWST) GmbH, Wien|AWST GmbH, Vienna
Biologie des Organismes et Ecosystèmes Aquatiques (BOREA), Paris|BOREA (Biology of Aquatic Organisms and Ecosystems), Paris
Universidade Federal Fluminense, Niterói|Fluminense Federal University, Niterói
Technische Universität Dresden|TU Dresden
Universidade Federal de Alagoas (LAPIS)|Federal University of Alagoas (LAPIS)
Universidade Federal de São Carlos (UFSCar)|Federal University of São Carlos (UFSCar)
Universidade Federal de Santa Catarina, Florianópolis|Federal University of Santa Catarina, Florianópolis
Sapienza Università di Roma|Sapienza University of Rome
Université Paris-Saclay, Palaiseau|Paris-Saclay University, Palaiseau
Universidad Rey Juan Carlos, Madrid|King Juan Carlos University, Madrid
Université de Strasbourg|University of Strasbourg
Instituto Tecnológico Vale–Desenvolvimento Sustentável (ITV‐DS), Belém|Vale Institute of Technology (ITV-DS), Belém
Université de Montréal|University of Montreal
Université Cadi Ayyad, Marrakesch|Cadi Ayyad University, Marrakesh
Université Cadi Ayyad, Safi|Cadi Ayyad University, Safi
Universidade Federal da Bahia|Federal University of Bahia
Università Politecnica delle Marche|Marche Polytechnic University
Institut Català de Ciències del Clima (IC3), Barcelona|Catalan Institute of Climate Sciences (IC3), Barcelona
Observatoire Midi-Pyrénées / IRAP|Midi-Pyrénées Observatory / IRAP
Centre National de Lutte Antiacridienne, Agadir|National Anti-Locust Centre, Agadir
Centre National de Lutte Antiacridienne (CNLA), Nouakchott|National Anti-Locust Centre (CNLA), Nouakchott
Centre National de Lutte contre le Criquet pélerin (CNLCP), Bamako|National Desert Locust Control Centre (CNLCP), Bamako
Universitat de Lleida|University of Lleida
Ludwig-Maximilians-Universität München|LMU Munich
Universitätsstraße 30, Bayreuth|University of Bayreuth
Kirensky Institute of Physics, Krasnojarsk|Kirensky Institute of Physics, Krasnoyarsk
CONAE, Argentinien|CONAE, Argentina
Chinese Academy of Sciences (ohne Institutsangabe)|Chinese Academy of Sciences (institute not stated)
DG Institut du Sahel/CILSS, Bamako|Sahel Institute (CILSS), Bamako
Institut National de la Protection des Végétaux (INPV), Algiers|National Plant Protection Institute (INPV), Algiers
Universidad Nacional de Córdoba|National University of Córdoba
Consiglio Nazionale delle Ricerche, Rom|National Research Council (CNR), Rome
Consiglio Nazionale delle Ricerche, Naples|National Research Council (CNR), Naples
Laboratoire d'Aérologie, Toulouse|Laboratory of Aerology, Toulouse
Université Bourgogne Franche-Comté, Dijon|University of Burgundy-Franche-Comté, Dijon
Universitat Rovira i Virgili, Tarragona|Rovira i Virgili University, Tarragona
Office Régional de Mise en Valeur de l’Eau Agricole du Tensift Haouz (ORMVAH)|Haouz Regional Agricultural Development Office (ORMVAH), Marrakesh
Agence de Bassin Hydraulique du Tensift (ABHT), Marrakesh|Tensift Hydraulic Basin Agency (ABHT), Marrakesh
Direction de la Météorologie Nationale (DMN), Casablanca|National Meteorological Directorate (DMN), Casablanca
Gestion de l’eau, Montpellier|G-EAU (Water Management), Montpellier
Universidad Peruana Cayetano Heredia, Lima|Cayetano Heredia University, Lima
Instituto de Hidrología de Llanuras, Azul|Institute of Plains Hydrology (IHLLA), Azul
Université de Toulon, Marseille|University of Toulon, Marseille
Institut de Recerca i Tecnologia Agroalimentàries (IRTA), Lleida|Institute of Agrifood Research and Technology (IRTA), Lleida
Université Paris Descartes|Paris Descartes University
Universidade de São Paulo|University of São Paulo
Institut de Recherche en Astrophysique et Planétologie, Toulouse|Research Institute in Astrophysics and Planetology, Toulouse
Instituto Politécnico Nacional (ESIME Ticomán)|National Polytechnic Institute (ESIME Ticomán)
Centro de Investigación en Ciencias de la Información Geoespacial, Mexico City|CentroGeo, Mexico City
División de Ingeniería Aeronáutica, Mexico City|Aeronautical Engineering Division, Ecatepec Institute of Technology, Mexico City
IMS, Université de Bordeaux|IMS, University of Bordeaux
Netherlands Space Office, Den Haag|Netherlands Space Office, The Hague
Institut de Recherche Pour le Dévelopement (IRD) Office, Mexico City|IRD Office, Mexico City
Université Bordeaux 1, Talence|University of Bordeaux 1, Talence
Ingeniería y Servicios Aerospaciales, Madrid|Aerospace Engineering and Services (INSA), Madrid
Universität Bern|University of Bern
Centre de Recherche Public Gabriel Lippmann, Luxembourg|Public Research Centre Gabriel Lippmann, Luxembourg
Instituto Pirenaico de Ecología, Zaragoza|Pyrenean Institute of Ecology, Zaragoza
Université de Versailles|University of Versailles
Instituto Nacional de Investigaciõn y Desarrollo Pesquero (INIDEP), Mar del Plata|National Institute for Fisheries Research and Development (INIDEP), Mar del Plata
Departamento Oceanografía, Buenos Aires|Department of Oceanography, Buenos Aires
Universidad Nacional Del sur and Instituto Argentino de Oceanografía, Bahía Blanca|National University of the South / Argentine Institute of Oceanography, Bahía Blanca
Centre Méditerranée, La Seyne-sur-Mer|Mediterranean Centre, La Seyne-sur-Mer
INRA Biométrie, Jouy-en-Josas|INRA Biometrics, Jouy-en-Josas
Istituto Nazionale di Geofisica e Vulcanologia, Rom|National Institute of Geophysics and Volcanology, Rome
Universidad de Alicante|University of Alicante
Universitetet i Bergen / Bjerknes Centre|University of Bergen / Bjerknes Centre
Universiteit Twente (ITC)|University of Twente (ITC)
Station Biologique de Roscoff|Roscoff Biological Station
Centro Valanghe di Arabba|Arabba Avalanche Centre
Milieux environnementaux, Paris|Environmental Media research unit, Paris
Universiteit Utrecht|Utrecht University
Observatori de l'Ebre|Ebro Observatory'''
D=dict(l.split('|') for l in D.split('\n'))
C={'Peking':'Beijing','Wien':'Vienna','München':'Munich','Rom':'Rome','Roma':'Rome','Kopenhagen':'Copenhagen','Warschau':'Warsaw','Firenze':'Florence','Neapel':'Naples','Xi’an':"Xi'an",'Sevilla':'Seville'}
def en(n):
    if n in D: return D[n]
    n=re.sub(r', ([^,]+)$',lambda m:', '+C.get(m[1],m[1]),n)
    return re.sub(r"^(Xi'an .*), Xi'an$",r'\1',n)
def titel(t): return re.sub(r'\s*; \[.*$','',t,flags=re.S)
# Ortszusatz bei Instituten ohne Regel und Zusammenlegung doppelter Institute, beides vor der Übersetzung (data.py, webdaten.py)
CITYDE={'Vienna':'Wien','Munich':'München','Rome':'Rom','Beijing':'Peking','Zürich':'Zürich'}
AL={'Ocean University of China, Qingdao':'Ocean University of China','FSSM, Université Cadi Ayyad, Marrakesch':'Université Cadi Ayyad, Marrakesch','DEIMOS, Lisbon':'DEIMOS Engenharia, Lisbon','Jiangsu Center for Collab. Innovation in Geographical Information Resource Development':'Jiangsu Center for Collab. Innovation in Geographical Information Resource Development and Application','Ministry OfWater Resources Information Center, Peking':'Information Center of Ministry of Water Resources of China, Peking','Collecte Localisation Satellites (CLS), Brest':'Collecte Localisation Satellites (CLS), Plouzané'}
