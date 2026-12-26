from base import *
AU=N('Australia'); W0=AU&B(112,-36,129,-13); NT=AU&B(129,-26,138,-10); SA=AU&B(129,-39,141,-26); QL=AU&P('138,-9 138,-26 141,-26 141,-29 149,-29 151.4,-28.6 152.2,-28.3 154,-28.15 156,-24 146,-9'); VI=AU&P('140.97,-33.95 142.4,-34.6 144.4,-35.7 146.4,-36 148.1,-36.1 148.2,-36.8 149.98,-37.5 151,-38 147,-39.3 140.9,-39.3'); TS=AU&B(143.4,-44,149,-39.35); FED='1901.0 Australia|UK;1931.95 Australia|AU'
T(AU,f'0 -;1846 New South Wales|UK;{FED}'); T(W0,f'0 -;1829.5 Western Australia|UK;{FED}'); T(SA,f'0 -;1836.98 South Australia|UK;{FED}'); T(NT,f'0 -;1863.5 Northern Territory|UK;{FED}'); T(QL,f'0 -;1859.45 Queensland|UK;{FED}'); T(VI,f'0 -;1851.5 Victoria|UK;{FED}'); T(TS,f'0 -;1825.9 Van Diemen’s Land|UK;1856 Tasmania|UK;{FED}')
T(AU&P('149.8,-33 150,-34.6 152,-34.6 152.4,-32.6 151,-32.4'),'1788.1 New South Wales|UK;1846 .',1); T(TS&P('146.9,-43.3 147.2,-41.9 146.7,-41 147.6,-40.9 148,-42 148,-43.3'),'1803.7 Van Diemen’s Land|UK;1825.9 .',1)
NZ=N('New Zealand'); T(NZ,'0 -;1840.4 New Zealand|UK;1931.95 New Zealand|NZ'); NG=N('Papua New Guinea'); PAP=NG&P('140,-5.2 141,-5 144,-6 147,-8 149.7,-8 151.4,-8 153,-9 155,-10 154,-12.4 140,-12'); T(NG,'0 -;1884.85 German New Guinea|DE;1920.96 New Guinea|UK;1931.95 New Guinea|AU;1949.5 Papua and New Guinea|AU;1971.5 Papua New Guinea|AU;1975.7 Papua New Guinea',2); T(PAP,'0 -;1884.85 British New Guinea|UK;1906.7 Papua|UK;1931.95 Papua|AU;1949.5 .',2); T(NG&B(154.4,-7,156.1,-5),'1884.85 -;1886.3 German New Guinea|DE;1920.96 .',2)
for s in '''Solomon Islands=1893.5 Solomon Islands|UK;1978.5 Solomon Islands
Vanuatu=1906.8 New Hebrides|UK;1980.6 Vanuatu
New Caledonia=1853.7 New Caledonia|FR
Fiji=1874.8 Fiji|UK;1970.8 Fiji
Samoa=1889 Samoa;1900.2 German Samoa|DE;1920.96 Western Samoa|UK;1931.95 Western Samoa|NZ;1962 Western Samoa
American Samoa=1889 Samoa;1900.3 American Samoa|US
French Polynesia=1842.7 French Polynesia|FR
Cook Islands=1888.8 Cook Islands|UK;1931.95 Cook Islands|NZ
Niue=1900.3 Niue|UK;1931.95 Niue|NZ
Kiribati=1892.4 Gilbert Islands|UK;1979.5 Kiribati
Tuvalu=1892.8 Ellice Islands|UK;1975.75 Tuvalu|UK;1978.8 Tuvalu
Nauru=1888.3 Nauru|DE;1920.96 Nauru|UK;1968.1 Nauru
Wallis and Futuna Islands=1887.3 Wallis and Futuna|FR
Pitcairn Islands=1838.9 Pitcairn Islands|UK
Norfolk Island=1788.2 Norfolk Island|UK;1814.2 -;1825.4 Norfolk Island|UK;1931.95 Norfolk Island|AU
Marshall Islands=1885.8 Marshall Islands|DE;1914.8 Marshall Islands|JP;1944.2 Marshall Islands|US;1986.8 Marshall Islands
Micronesia=1885.99 Caroline Islands|ES;1899.5 Caroline Islands|DE;1914.8 Caroline Islands|JP;1945.67 Micronesia|US;1986.85 Micronesia
Palau=1885.99 Palau|ES;1899.5 Palau|DE;1914.8 Palau|JP;1944.9 Palau|US;1994.8 Palau
Northern Mariana Islands=1668.5 Mariana Islands|ES;1899.5 Mariana Islands|DE;1914.8 Mariana Islands|JP;1944.6 Northern Mariana Islands|US
Guam=1668.5 Mariana Islands|ES;1898.9 Guam|US
British Indian Ocean Territory=1810.9 British Indian Ocean Territory|UK
French Southern and Antarctic Lands=1893 Kerguelen|FR
Indian Ocean Territories=1857.3 Cocos and Christmas Islands|UK;1957.9 Cocos and Christmas Islands|AU
Ashmore and Cartier Islands=1878 Ashmore and Cartier Islands|UK;1931.95 Ashmore and Cartier Islands|AU
Heard I. and McDonald Islands=1910 Heard Island|UK;1947.98 Heard Island|AU'''.split('\n'): n,t=s.split('=',1); T(N(n),'0 -;'+t)
T(N('Tonga'),'0 Tonga;1900.4 Tonga|UK;1970.42 Tonga')
F(1279,1815,'Aboriginal Australians 134,-24.4,8,3'); F(1279,1815,'Māori 175.6,-38.8,1.6,.9'); F(1279,1700,'Hawaiians -156.6,20.4,2,.8'); F(1279,1880,'Fijians 178,-17.8,1.2,.6','Kanak 165.4,-21.2,1,.7','Samoans -172,-13.8,1,.4'); F(1279,1815,'Tahitians -149.4,-17.6,1,.4','Papuans 144.4,-6.4,2.4,1','Chamorro 144.8,14.6,.6,1'); F(1880,1880,'Papuans 144.4,-6.4,2.4,1')
