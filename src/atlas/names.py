# own-language names of the states of the past that the new sheets hold; a state with today's name takes today's
import json
import os
A=os.path.dirname(os.path.abspath(__file__))+'/../../public/lightweight-globe/atlas/'
T='''
cy|Gwynedd=Gwynedd
ga|Irish Free State=Saorstát Éireann
fr|Gascony=Gascogne;Provence=Provence;Franche-Comté=Franche-Comté;New France=Nouvelle-France;Acadia=Acadie;Saint-Domingue=Saint-Domingue;Louisiana=Louisiane;Saar=Sarre;French Somaliland=Côte française des Somalis;Afars and Issas=Territoire des Afars et des Issas;French Congo=Congo français;French Equatorial Africa=Afrique-Équatoriale française;French West Africa=Afrique-Occidentale française;French Cameroons=Cameroun français;French Togoland=Togo français;French Indochina=Indochine française;Cochinchina=Cochinchine;French zone=Zone française;Belgian Congo=Congo belge;Congo Free State=État indépendant du Congo;Ruanda-Urundi=Ruanda-Urundi;Congo (Léopoldville)=Congo-Léopoldville;Congo (Brazzaville)=Congo-Brazzaville;Zaire=Zaïre;Upper Volta=Haute-Volta;Dahomey=Dahomey;Ivory Coast=Côte d’Ivoire;Fezzan=Fezzan;French Guiana=Guyane française;Kerguelen=Kerguelen;French Polynesia=Polynésie française;Crusader states=États latins d’Orient;Monaco=Monaco;Savoy=Savoie;Haiti=Haïti
it|Kingdom of Sicily=Regno di Sicilia;Sicily=Sicilia;Naples=Napoli;Naples and Sicily=Napoli e Sicilia;Two Sicilies=Due Sicilie;Pisa=Pisa;Genoa=Genova;Venice=Venezia;Milan=Milano;Florence=Firenze;Tuscany=Toscana;Modena=Modena;Parma=Parma;Parma and Modena=Parma e Modena;Papal States=Stato della Chiesa;Sardinia=Sardegna;Kingdom of Sardinia=Regno di Sardegna;Italian Libya=Libia italiana;Italian Somaliland=Somalia italiana;Italian East Africa=Africa Orientale Italiana;Dodecanese=Isole Italiane dell’Egeo;Trieste=Trieste;Knights of St John=Ordine di San Giovanni;Vatican City=Città del Vaticano;San Marino=San Marino
es|Castile=Castilla;Aragon=Aragón;Navarre=Navarra;Majorca=Mallorca;Santo Domingo=Santo Domingo;New Spain=Nueva España;New Granada=Nueva Granada;Quito=Quito;Florida=Florida;Trinidad=Trinidad;United Provinces=Provincias Unidas del Río de la Plata;Federal League=Liga Federal;Spanish Morocco=Marruecos español;Spanish Sahara=Sahara español;Spanish Guinea=Guinea Española;Caroline Islands=Carolinas;Mariana Islands=Marianas;Peru=Perú;Mexico=México;Panama=Panamá;Cuba=Cuba;Puerto Rico=Puerto Rico;Central America=Centroamérica
pt|Brazil=Brasil;Goa=Goa;Angola=Angola;Mozambique=Moçambique;Portuguese Timor=Timor Português;Portuguese Guinea=Guiné Portuguesa;Cape Verde=Cabo Verde;São Tomé=São Tomé;Macau=Macau;Muscat=Mascate;East Timor=Timor-Leste
nl|Holland=Holland;Flanders=Vlaanderen;Habsburg Netherlands=Habsburgse Nederlanden;Spanish Netherlands=Spaanse Nederlanden;Austrian Netherlands=Oostenrijkse Nederlanden;Dutch Brazil=Nederlands-Brazilië;New Netherland=Nieuw-Nederland;Dutch Guiana=Nederlands-Guiana;Essequibo and Berbice=Essequebo en Berbice;Dutch East Indies=Nederlands-Indië;Dutch New Guinea=Nederlands-Nieuw-Guinea;Dutch Formosa=Nederlands-Formosa;Orange Free State=Oranje Vrijstaat;Transvaal=Transvaal;Cape Colony=Kaapkolonie
de|Teutonic Order=Deutscher Orden;Livonian Order=Livländischer Orden;Duchy of Prussia=Herzogtum Preußen;Prussia=Preußen;Small German states=Deutsche Kleinstaaten;German states=Deutsche Staaten;Saxony=Sachsen;Bavaria=Bayern;Hanover=Hannover;Württemberg=Württemberg;Baden=Baden;Hesse=Hessen;Mecklenburg=Mecklenburg;Oldenburg=Oldenburg;Nassau=Nassau;Holstein=Holstein;Habsburg Monarchy=Habsburgermonarchie;Austrian Empire=Kaisertum Österreich;Austria-Hungary=Österreich-Ungarn;German Empire=Deutsches Reich;Kamerun=Kamerun;Togoland=Togoland;German East Africa=Deutsch-Ostafrika;German South West Africa=Deutsch-Südwestafrika;German New Guinea=Deutsch-Neuguinea;German Samoa=Deutsch-Samoa;Kiautschou=Kiautschou;Bohemia-Moravia=Böhmen und Mähren;Danzig=Danzig;Berlin=Berlin;West Berlin=West-Berlin;West Germany=Bundesrepublik Deutschland;East Germany=Deutsche Demokratische Republik;Holy Roman Empire=Heiliges Römisches Reich;Swiss Confederacy=Eidgenossenschaft
sv|Swedish Pomerania=Svenska Pommern;Bremen-Verden=Bremen-Verden;New Sweden=Nya Sverige;Sweden-Norway=Sverige-Norge
da|Kalmar Union=Kalmarunionen;Denmark-Norway=Danmark-Norge;Schleswig=Slesvig;Danish West Indies=Dansk Vestindien
pl|Polish duchies=Księstwa polskie;Congress Poland=Królestwo Polskie;Kraków=Kraków;Poland-Lithuania=Rzeczpospolita
lt|Lithuania=Lietuva
lv|Courland=Kurzeme
hu|Transylvania=Erdély;Royal Hungary=Királyi Magyarország
ro|Wallachia=Țara Românească;Moldavia=Moldova
hr|Ragusa=Dubrovnik
sr|Serbia=Србија;Kingdom of the Serbs, Croats and Slovenes=Краљевина Срба, Хрвата и Словенаца;Yugoslavia=Југославија;Montenegro=Црна Гора
bs|Bosnia=Bosna
mk|Macedonia=Македонија
bg|Eastern Rumelia=Източна Румелия
cs|Czechoslovakia=Československo
sk|Slovakia=Slovensko
uk|Galicia-Volhynia=Галицько-Волинське князівство;Cossack Hetmanate=Гетьманщина
ru|Rus principalities=Русские княжества;Novgorod=Новгород;Pskov=Псков;Moscow=Москва;Ryazan=Рязань;Russia=Россия;Russian Empire=Российская империя;Soviet Russia=Советская Россия;Soviet Union=Советский Союз;Russian America=Русская Америка;Soviet zone=Советская зона;Port Arthur=Порт-Артур
el|Byzantine Empire=Βασιλεία Ῥωμαίων;Trebizond=Τραπεζοῦς;Epirus=Ἤπειρος;Achaea=Αχαΐα;Duchy of Athens=Αθήνα;Ionian Islands=Ἰόνιοι Νῆσοι;Crete=Κρήτη;Samos=Σάμος
tr|Ottoman Empire=Osmanlı İmparatorluğu;Northern Cyprus=Kuzey Kıbrıs;Turkey=Türkiye
crh|Crimean Khanate=Qırım Hanlığı
tt|Kazan Khanate=Казан ханлыгы;Golden Horde=Алтын Урда;Great Horde=Олы Урда;Khanate of Sibir=Себер ханлыгы;Astrakhan Khanate=Әстерхан ханлыгы
ka|Kingdom of Georgia=საქართველო;Georgia=საქართველო;Kartli and Kakheti=ქართლი და კახეთი;Imereti=იმერეთი
hy|Cilician Armenia=Կիլիկիա
az|Shirvan=Şirvan;Azerbaijani khanates=Azərbaycan xanlıqları
kk|Kazakh Khanate=Қазақ хандығы
uz|Uzbek Khanate=Oʻzbek xonligi;Bukhara=Buxoro;Khiva=Xiva;Kokand=Qoʻqon
fa|Ilkhanate=ایلخانان;Timurid Empire=تیموریان;Aq Qoyunlu=آق‌قویونلو;Safavid Empire=صفویان;Persia=ایران;Iran=ایران;Durrani Empire=امپراتوری درانی;Mughal Empire=گورکانیان;Delhi Sultanate=سلطنت دهلی;Sultanate of Rum=سلجوقیان روم;Bahmani Sultanate=بهمنیان
ar|Mamluk Sultanate=سلطنة المماليك;Hejaz=الحجاز;Najd=نجد;Jabal Shammar=جبل شمر;Asir=عسير;Jabrids=الجبور;Bani Khalid=بنو خالد;Yemen=اليمن;Yemen Arab Republic=الجمهورية العربية اليمنية;South Yemen=اليمن الجنوبي;Oman=عُمان;Trucial States=الإمارات المتصالحة;Aden Protectorate=محمية عدن;Transjordan=شرق الأردن;West Bank=الضفة الغربية;Gaza Strip=قطاع غزة;United Arab Republic=الجمهورية العربية المتحدة;Marinid Morocco=المرينيون;Morocco=المغرب;Tlemcen=تلمسان;Hafsid Sultanate=الحفصيون;Algiers=الجزائر;Tunis=تونس;Tripoli=طرابلس;Egypt=مصر;Funj Sultanate=سلطنة سنار;Darfur=دارفور;Mahdist State=الدولة المهدية;Anglo-Egyptian Sudan=السودان;Wadai=وداي;Granada=غرناطة;Zanzibar=زنجبار;Adal=عدل;Ifat=إيفات;Harar=هرر;Timbuktu=تمبكتو;Palestine=فلسطين;Swahili coast=ساحل الزنج
he|Sinai=סיני;Golan=הגולן
am|Ethiopia=ኢትዮጵያ
hi|Rajput states=राजपूताना;Malwa=मालवा;Maratha Confederacy=मराठा साम्राज्य;Orissa=उत्कल;Oudh=अवध;India=भारत;Kashmir=कश्मीर;Gujarat=गुजरात
ne|Nepal=नेपाल;Malla kingdoms=मल्ल राज्य
dz|Tibet=བོད;Bhutan=འབྲུག་ཡུལ;Sikkim=འབྲས་ལྗོངས;Ladakh=ལ་དྭགས
bn|Bengal=বাংলা;East Pakistan=পূর্ব পাকিস্তান;Ahom Kingdom=আহোম ৰাজ্য
ur|Sindh=سندھ;Kalat=قلات;Multan=ملتان;Pakistan=پاکستان
si|Sinhalese kingdoms=සිංහල රාජධානි;Kotte=කෝට්ටේ;Kandy=මහනුවර;Ceylon=ලංකාව;Sri Lanka=ශ්‍රී ලංකාව
my|Pagan=ပုဂံ;Ava=အင်းဝ;Pegu=ပဲခူး;Burma=မြန်မာ;Arakan=ရခိုင်
th|Sukhothai=สุโขทัย;Ayutthaya=อยุธยา;Lan Na=ล้านนา;Siam=สยาม;Nakhon Si Thammarat=นครศรีธรรมราช
lo|Lan Xang=ລ້ານຊ້າງ;Laotian kingdoms=ອານາຈັກລາວ;Laos=ລາວ
km|Khmer Empire=ចក្រភពខ្មែរ;Cambodia=កម្ពុជា
vi|Đại Việt=Đại Việt;Vietnam=Việt Nam;North Vietnam=Việt Nam Dân chủ Cộng hòa;South Vietnam=Việt Nam Cộng hòa
ms|Malacca=Melaka;Malay states=Negeri-negeri Melayu;Johor=Johor;Brunei=Brunei;Malaya=Persekutuan Tanah Melayu
id|Aceh=Aceh;Majapahit=Majapahit;Java=Jawa;Moluccas=Maluku;Sumatran kingdoms=Kerajaan-kerajaan Sumatra;Ternate and Tidore=Ternate dan Tidore
fil|Philippines=Pilipinas;Maguindanao=Maguindanao;Sulu=Sulu
zh|Yuan Empire=大元;Ming Empire=大明;Southern Ming=南明;Qing Empire=大清;China=中國;People’s Republic of China=中华人民共和国;Yarkent Khanate=叶尔羌汗国;Hainan=海南
zht|Tungning=東寧;Republic of China=中華民國;Taiwan=臺灣;Hong Kong=香港
mn|Northern Yuan=Умард Юань;Khalkha Mongols=Халх;Oirats=Ойрад;Dzungar Khanate=Зүүнгарын хаант улс;Khoshut Khanate=Хошуудын хаант улс;Mongolia=Монгол;Chagatai Khanate=Цагаадайн улс;Moghulistan=Моголистан
tyv|Tannu Tuva=Таңды-Тыва
ja|Japan=日本;Ryukyu=琉球;Karafuto=樺太;Kwantung=關東州;Manchukuo=滿洲國;Mengjiang=蒙疆;Occupied China=日本占領地;Ryukyu Islands=琉球諸島;Bonin Islands=小笠原諸島
ko|Goryeo=고려;Korea=조선;Korean Empire=대한제국;Soviet zone of Korea=소련 군정;American zone of Korea=미군정;North Korea=조선민주주의인민공화국;South Korea=대한민국
mg|Merina=Imerina;Madagascar=Madagasikara;Sakalava=Sakalava
sn|Zimbabwe=Zimbabwe;Great Zimbabwe=Dzimba-dza-mabwe
sw|Kilwa=Kilwa;Tanganyika=Tanganyika
ha|Hausa states=Hausa Bakwai;Sokoto=Sakkwato
yo|Oyo=Ọ̀yọ́;Yoruba cities=Ilẹ̀ Yorùbá;Yoruba states=Ilẹ̀ Yorùbá
rw|Rwanda=u Rwanda
rn|Burundi=Uburundi
st|Basutoland=Lesotho
ss|Swaziland=eSwatini
zu|Zululand=KwaZulu
haw|Hawaii=Hawaiʻi
mi|New Zealand=Aotearoa
nah|Aztec Empire=Ēxcān Tlahtōlōyān;Tlaxcala=Tlaxcallān
qu|Inca Empire=Tawantinsuyu;Cusco=Qusqu;Vilcabamba=Willkapampa
kl|Greenland=Kalaallit Nunaat
fo|Faroe Islands=Føroyar
'''
D=json.load(open(A+'data.json',encoding='utf8'))['countries']; own=json.load(open(A+'own.json',encoding='utf8')); lands={c[0]:[o or c[0],l] for c,o,l in zip(D,own['lands'],own['langs'])}
new={}
for line in T.strip().split('\n'):
    l,b=line.split('|',1)
    for e in b.split(';'): n,t=e.split('=',1); new[n]=[t,l]
ALIAS={'Portugal':'Portugal','Serbia':'Serbia','Taiwan':'Taiwan','São Tomé and Príncipe':'São Tomé and Principe','East Timor':'Timor-Leste','Ivory Coast':"Côte d'Ivoire",'Swaziland':'eSwatini','Macau':'Macao','Congo (Brazzaville)':'Congo','US Virgin Islands':'United States Virgin Islands','Falkland Islands':'Falkland Islands / Malvinas','Saint-Pierre and Miquelon':'Saint Pierre and Miquelon','Western Samoa':'Samoa','Saint-Martin':'St-Martin','Saint-Barthélemy':'St-Barthélemy','Cape Verde':'Cabo Verde','Bosnia and Herzegovina':'Bosnia and Herzegovina'}
import glob,re
seen={}
for f in sorted(glob.glob(A+'years/*.json')):
    y=int(re.findall(r'(\d+)\.json',f)[0])
    if y==1920: continue
    for s in json.load(open(f,encoding='utf8'))['states']: seen.setdefault(s[0],[]).append(y)
out={}; rest=[]
for n in seen:
    v=new.get(n) or lands.get(n) or lands.get(ALIAS.get(n,'')) or own['past'].get(n)
    if not v: rest.append(n)
    elif v[0]!=n or v[1]!='en': out[n]=v
own['past']=out; json.dump(own,open(A+'own.json','w',encoding='utf8',newline=''),ensure_ascii=False,separators=(',',':'))
print(len(seen),len(out)); print('NOT IN ANY SHEET',[n for n in new if n not in seen]); print('ENGLISH KEPT',' | '.join(rest))
