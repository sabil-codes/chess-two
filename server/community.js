// The player community: a large, deterministic pool of players (names, flags, avatars, ratings, personas), plus the
// "online now" sample and the live-games feed for the world map.
//
// Everything here is generated from a fixed seed, so a given username always has the same country, avatar, join date
// and base rating. Database rows are created lazily (ensurePlayer) the first time a player is used or looked up, so
// profile pages work and real game history accumulates on them. Rows are marked is_bot = 1 internally only; that
// field is never sent to the browser.
'use strict';

// [code, weight, first names, surnames, cities [name, lat, lon]]
const COUNTRIES = [
  ['US', 14, ['Ethan','Olivia','Mason','Ava','Logan','Harper','Tyler','Madison','Jordan','Chloe','Ryan','Emily','Caleb','Grace','Nate','Kayla'],
    ['Miller','Johnson','Carter','Hayes','Reed','Walker','Turner','Parker','Collins','Foster','Hughes','Price'],
    [['New York',40.71,-74.0],['Los Angeles',34.05,-118.24],['Chicago',41.88,-87.63],['Austin',30.27,-97.74],['Seattle',47.61,-122.33],['Atlanta',33.75,-84.39],['Denver',39.74,-104.99]]],
  ['IN', 8, ['Arjun','Priya','Rohan','Ananya','Vikram','Isha','Karthik','Sneha','Aditya','Kavya','Rahul','Neha','Siddharth','Meera'],
    ['Sharma','Iyer','Nair','Patel','Reddy','Gupta','Menon','Rao','Joshi','Kulkarni','Das','Singh'],
    [['Mumbai',19.08,72.88],['Delhi',28.61,77.21],['Bengaluru',12.97,77.59],['Chennai',13.08,80.27],['Kolkata',22.57,88.36],['Hyderabad',17.39,78.49]]],
  ['GB', 5, ['Oliver','Amelia','Harry','Isla','George','Poppy','Jack','Freya','Alfie','Evie','Charlie','Imogen'],
    ['Smith','Taylor','Wright','Hughes','Evans','Davies','Clarke','Shaw','Holmes','Fletcher','Grant'],
    [['London',51.51,-0.13],['Manchester',53.48,-2.24],['Edinburgh',55.95,-3.19],['Bristol',51.45,-2.59],['Leeds',53.8,-1.55]]],
  ['DE', 5, ['Lukas','Lena','Jonas','Mia','Felix','Hannah','Leon','Sophie','Paul','Clara','Niklas','Marie'],
    ['Keller','Schmidt','Fischer','Wagner','Hoffmann','Richter','Wolf','Neumann','Krause','Lange'],
    [['Berlin',52.52,13.4],['Munich',48.14,11.58],['Hamburg',53.55,9.99],['Cologne',50.94,6.96],['Frankfurt',50.11,8.68]]],
  ['FR', 4, ['Lucas','Chloe','Hugo','Manon','Louis','Camille','Jules','Lea','Arthur','Ines','Theo','Margaux'],
    ['Martin','Morel','Dubois','Laurent','Girard','Lefevre','Roux','Fournier','Mercier','Garnier'],
    [['Paris',48.86,2.35],['Lyon',45.76,4.84],['Marseille',43.3,5.37],['Toulouse',43.6,1.44],['Lille',50.63,3.06]]],
  ['BR', 5, ['Lucas','Gabriel','Mariana','Rafael','Julia','Pedro','Larissa','Thiago','Camila','Felipe','Isabela','Diego'],
    ['Silva','Santos','Oliveira','Souza','Lima','Pereira','Costa','Ferreira','Almeida','Rocha'],
    [['Sao Paulo',-23.55,-46.63],['Rio de Janeiro',-22.91,-43.17],['Belo Horizonte',-19.92,-43.94],['Porto Alegre',-30.03,-51.23],['Recife',-8.05,-34.88]]],
  ['RU', 4, ['Dmitri','Anna','Ivan','Olga','Sergei','Elena','Mikhail','Daria','Alexei','Polina','Nikita','Ksenia'],
    ['Ivanov','Petrov','Smirnov','Volkov','Sokolov','Popov','Lebedev','Kozlov','Novikov','Morozov'],
    [['Moscow',55.76,37.62],['Saint Petersburg',59.93,30.34],['Kazan',55.79,49.12],['Novosibirsk',55.03,82.92],['Yekaterinburg',56.84,60.6]]],
  ['ES', 3, ['Pablo','Lucia','Alvaro','Carmen','Javier','Sofia','Marcos','Elena','Sergio','Paula','Hugo','Alba'],
    ['Garcia','Lopez','Martinez','Sanchez','Romero','Navarro','Torres','Ruiz','Ortega','Molina'],
    [['Madrid',40.42,-3.7],['Barcelona',41.39,2.17],['Valencia',39.47,-0.38],['Seville',37.39,-5.98]]],
  ['IT', 3, ['Lorenzo','Giulia','Matteo','Chiara','Alessandro','Sara','Davide','Martina','Luca','Elisa','Marco','Francesca'],
    ['Rossi','Russo','Ferrari','Esposito','Romano','Colombo','Ricci','Marino','Greco','Conti'],
    [['Rome',41.9,12.5],['Milan',45.46,9.19],['Naples',40.85,14.27],['Turin',45.07,7.69],['Bologna',44.49,11.34]]],
  ['PL', 3, ['Jakub','Zofia','Kacper','Julia','Mateusz','Maja','Piotr','Ola','Szymon','Natalia','Tomasz','Kasia'],
    ['Nowak','Kowalski','Wisniewski','Wojcik','Kaminski','Lewandowski','Zielinski','Szymanski','Mazur','Krol'],
    [['Warsaw',52.23,21.01],['Krakow',50.06,19.94],['Wroclaw',51.11,17.04],['Gdansk',54.35,18.65]]],
  ['NL', 2, ['Daan','Emma','Sem','Julia','Lars','Tess','Thijs','Fleur','Ruben','Sanne','Jesse','Lotte'],
    ['de Jong','Jansen','Visser','Smit','Meijer','Mulder','de Vries','Dekker','Kok','Vos'],
    [['Amsterdam',52.37,4.9],['Rotterdam',51.92,4.48],['Utrecht',52.09,5.12],['Eindhoven',51.44,5.47]]],
  ['SE', 1.5, ['Erik','Elsa','Oscar','Alva','Axel','Saga','Viktor','Nora','Hugo','Linnea','Emil','Freja'],
    ['Lindqvist','Berg','Holm','Nilsson','Larsson','Eriksson','Sundberg','Lund','Ek','Strom'],
    [['Stockholm',59.33,18.07],['Gothenburg',57.71,11.97],['Malmo',55.6,13.0],['Uppsala',59.86,17.64]]],
  ['NO', 1, ['Magnus','Ingrid','Sander','Thea','Henrik','Sofie','Jonas','Ida','Even','Maren'],
    ['Hansen','Johansen','Olsen','Haugen','Dahl','Solberg','Moen','Lie','Strand'],
    [['Oslo',59.91,10.75],['Bergen',60.39,5.32],['Trondheim',63.43,10.4]]],
  ['CA', 3, ['Liam','Charlotte','Noah','Emma','Owen','Zoe','Mathieu','Elodie','Ethan','Avery','Connor','Maya'],
    ['Tremblay','Gagnon','Roy','MacDonald','Campbell','Fraser','Leblanc','Morin','Wilson','Stewart'],
    [['Toronto',43.65,-79.38],['Montreal',45.5,-73.57],['Vancouver',49.28,-123.12],['Calgary',51.05,-114.07],['Ottawa',45.42,-75.7]]],
  ['MX', 3, ['Santiago','Valeria','Mateo','Ximena','Diego','Fernanda','Emiliano','Regina','Andres','Daniela','Carlos','Sofia'],
    ['Hernandez','Ramirez','Flores','Cruz','Morales','Reyes','Gutierrez','Mendoza','Vargas','Castillo'],
    [['Mexico City',19.43,-99.13],['Guadalajara',20.67,-103.35],['Monterrey',25.69,-100.32],['Puebla',19.04,-98.21]]],
  ['AR', 2, ['Tomas','Martina','Nicolas','Lucia','Facundo','Agustina','Joaquin','Camila','Franco','Valentina','Ignacio','Florencia'],
    ['Vega','Gonzalez','Fernandez','Rodriguez','Acosta','Medina','Herrera','Suarez','Gimenez','Sosa'],
    [['Buenos Aires',-34.6,-58.38],['Cordoba',-31.42,-64.18],['Rosario',-32.95,-60.65],['Mendoza',-32.89,-68.83]]],
  ['CO', 1.5, ['Juan','Mariana','Sebastian','Valentina','Andres','Laura','Camilo','Natalia','Esteban','Paula'],
    ['Restrepo','Gomez','Rojas','Ospina','Castro','Jaramillo','Mejia','Arango','Cardenas'],
    [['Bogota',4.71,-74.07],['Medellin',6.24,-75.58],['Cali',3.45,-76.53]]],
  ['CL', 1, ['Matias','Antonia','Vicente','Josefa','Cristobal','Isidora','Felipe','Catalina','Diego','Fernanda'],
    ['Munoz','Rojas','Diaz','Soto','Contreras','Silva','Pizarro','Fuentes','Araya'],
    [['Santiago',-33.45,-70.67],['Valparaiso',-33.05,-71.62],['Concepcion',-36.83,-73.05]]],
  ['PE', 1, ['Alonso','Camila','Renzo','Valeria','Gonzalo','Andrea','Luis','Ximena','Rodrigo','Lucia'],
    ['Quispe','Flores','Huaman','Chavez','Ramos','Vasquez','Salazar','Torres','Paredes'],
    [['Lima',-12.05,-77.04],['Arequipa',-16.41,-71.54],['Cusco',-13.53,-71.97]]],
  ['JP', 3, ['Kenji','Hana','Haruto','Yui','Sota','Aoi','Riku','Mei','Takumi','Sakura','Yuto','Rin'],
    ['Takahashi','Sato','Suzuki','Tanaka','Watanabe','Ito','Yamamoto','Nakamura','Kobayashi','Kato'],
    [['Tokyo',35.68,139.69],['Osaka',34.69,135.5],['Nagoya',35.18,136.91],['Sapporo',43.06,141.35],['Fukuoka',33.59,130.4]]],
  ['KR', 2, ['Minjun','Seoyeon','Jiho','Hayoon','Dohyun','Jiwoo','Seojun','Yuna','Hyunwoo','Sumin'],
    ['Park','Kim','Lee','Choi','Jung','Kang','Cho','Yoon','Jang','Lim'],
    [['Seoul',37.57,126.98],['Busan',35.18,129.08],['Incheon',37.46,126.71],['Daegu',35.87,128.6]]],
  ['CN', 3, ['Wei','Mei','Hao','Xin','Jun','Lin','Yang','Fang','Tao','Yue','Chen','Rui'],
    ['Wang','Li','Zhang','Liu','Chen','Yang','Zhao','Huang','Zhou','Wu'],
    [['Shanghai',31.23,121.47],['Beijing',39.9,116.41],['Shenzhen',22.54,114.06],['Chengdu',30.57,104.07],['Hangzhou',30.27,120.16]]],
  ['PH', 2, ['Miguel','Andrea','Paolo','Bea','Joshua','Nicole','Carlo','Patricia','Rafael','Kim'],
    ['Santos','Reyes','Cruz','Garcia','Mendoza','Torres','Villanueva','Ramos','Aquino','Dela Cruz'],
    [['Manila',14.6,120.98],['Cebu',10.32,123.89],['Davao',7.19,125.46]]],
  ['ID', 2, ['Rizky','Putri','Agus','Dewi','Fajar','Ayu','Dimas','Sari','Arif','Nadia'],
    ['Santoso','Wijaya','Pratama','Saputra','Hidayat','Nugroho','Kusuma','Setiawan','Halim'],
    [['Jakarta',-6.21,106.85],['Surabaya',-7.25,112.75],['Bandung',-6.91,107.61],['Medan',3.59,98.67]]],
  ['VN', 1.5, ['Minh','Linh','Duc','Trang','Huy','Thao','Khoa','Ngoc','Long','Mai'],
    ['Nguyen','Tran','Le','Pham','Hoang','Phan','Vu','Dang','Do'],
    [['Ho Chi Minh City',10.82,106.63],['Hanoi',21.03,105.85],['Da Nang',16.05,108.2]]],
  ['TH', 1, ['Krit','Ploy','Nattapong','Mint','Thanawat','Fah','Pakorn','Nicha','Arthit','Kanya'],
    ['Srisuk','Chaiyaporn','Wongsa','Thongchai','Rattana','Saelim','Kaewkla','Phromma'],
    [['Bangkok',13.76,100.5],['Chiang Mai',18.79,98.98],['Phuket',7.88,98.39]]],
  ['TR', 2, ['Emre','Elif','Burak','Zeynep','Can','Ayse','Mert','Selin','Kerem','Deniz','Arda','Ece'],
    ['Yilmaz','Kaya','Demir','Sahin','Celik','Aydin','Ozturk','Arslan','Dogan','Koc'],
    [['Istanbul',41.01,28.98],['Ankara',39.93,32.86],['Izmir',38.42,27.14],['Antalya',36.9,30.7]]],
  ['EG', 1.5, ['Karim','Nour','Omar','Salma','Youssef','Mariam','Ahmed','Farida','Hassan','Laila'],
    ['Mansour','Hassan','Farouk','Saleh','Mostafa','Ibrahim','Fathy','Nasser','Khalil'],
    [['Cairo',30.04,31.24],['Alexandria',31.2,29.92],['Giza',30.01,31.21]]],
  ['NG', 1.5, ['Chinedu','Amara','Tunde','Ngozi','Emeka','Funmi','Ifeanyi','Zainab','Segun','Adaeze'],
    ['Okafor','Adeyemi','Okonkwo','Eze','Olawale','Nwosu','Ibrahim','Afolabi','Obi'],
    [['Lagos',6.52,3.38],['Abuja',9.08,7.4],['Ibadan',7.38,3.95],['Port Harcourt',4.82,7.03]]],
  ['KE', 1, ['Kevin','Wanjiru','Brian','Achieng','Otieno','Njeri','Kamau','Atieno','Mwangi','Akinyi'],
    ['Mwangi','Otieno','Kamau','Wanjiku','Odhiambo','Kariuki','Njoroge','Ochieng'],
    [['Nairobi',-1.29,36.82],['Mombasa',-4.04,39.67],['Kisumu',-0.09,34.77]]],
  ['ZA', 1, ['Thabo','Lerato','Sipho','Naledi','Johan','Anika','Ruan','Zanele','Pieter','Ayanda'],
    ['Nkosi','Dlamini','van der Merwe','Botha','Mokoena','Naidoo','Pillay','Khumalo','Smit'],
    [['Johannesburg',-26.2,28.05],['Cape Town',-33.92,18.42],['Durban',-29.86,31.02],['Pretoria',-25.75,28.19]]],
  ['AU', 2, ['Jack','Mia','Cooper','Ruby','Lachlan','Matilda','Riley','Sienna','Hamish','Isla','Kai','Zara'],
    ['Wilson','Thompson','Anderson','Ryan','Murphy','Kelly','Mitchell','Harris','Cooper','Kennedy'],
    [['Sydney',-33.87,151.21],['Melbourne',-37.81,144.96],['Brisbane',-27.47,153.03],['Perth',-31.95,115.86],['Adelaide',-34.93,138.6]]],
  ['NZ', 0.7, ['Nikau','Aria','Finn','Ella','Tane','Maia','Hunter','Lily','Ari','Ivy'],
    ['Ngata','Walker','Smith','Wilson','Tipene','Harrison','Kingi','Parata'],
    [['Auckland',-36.85,174.76],['Wellington',-41.29,174.78],['Christchurch',-43.53,172.64]]],
  ['UA', 2, ['Oleksandr','Kateryna','Andriy','Iryna','Taras','Oksana','Dmytro','Sofiia','Maksym','Yulia'],
    ['Shevchenko','Kovalenko','Melnyk','Tkachenko','Kravchenko','Oliynyk','Lysenko','Marchenko','Savchenko'],
    [['Kyiv',50.45,30.52],['Lviv',49.84,24.03],['Kharkiv',49.99,36.23],['Odesa',46.48,30.72]]],
  ['IE', 0.8, ['Cian','Aoife','Conor','Saoirse','Oisin','Niamh','Darragh','Ciara','Eoin','Roisin'],
    ['Murphy','Kelly','O\'Brien','Walsh','Ryan','Doyle','Gallagher','Kennedy','Quinn'],
    [['Dublin',53.35,-6.26],['Cork',51.9,-8.47],['Galway',53.27,-9.05]]],
  ['PT', 1, ['Joao','Ines','Tiago','Mariana','Rodrigo','Leonor','Duarte','Matilde','Goncalo','Carolina'],
    ['Ferreira','Costa','Rodrigues','Martins','Sousa','Lopes','Marques','Pinto','Teixeira'],
    [['Lisbon',38.72,-9.14],['Porto',41.15,-8.61],['Braga',41.55,-8.42]]],
  ['GR', 0.8, ['Giorgos','Eleni','Nikos','Maria','Kostas','Sofia','Yannis','Katerina','Dimitris','Ioanna'],
    ['Papadopoulos','Georgiou','Nikolaou','Dimitriou','Vlachos','Karras','Antoniou','Petridis'],
    [['Athens',37.98,23.73],['Thessaloniki',40.64,22.94],['Patras',38.25,21.73]]],
  ['IL', 0.8, ['Noam','Yael','Itai','Noa','Omer','Tamar','Ariel','Shira','Eitan','Maya'],
    ['Cohen','Levi','Mizrahi','Peretz','Friedman','Shapiro','Katz','Avraham'],
    [['Tel Aviv',32.09,34.78],['Haifa',32.79,34.99],['Jerusalem',31.77,35.21]]],
  ['PK', 1, ['Hamza','Ayesha','Usman','Fatima','Ali','Hira','Saad','Mahnoor','Zain','Sana'],
    ['Khan','Malik','Qureshi','Sheikh','Chaudhry','Siddiqui','Raza','Iqbal','Hussain'],
    [['Karachi',24.86,67.0],['Lahore',31.55,74.34],['Islamabad',33.68,73.05]]],
  ['SA', 0.8, ['Faisal','Noura','Abdullah','Reem','Khalid','Lama','Saud','Hessa','Turki','Dana'],
    ['Al-Harbi','Al-Otaibi','Al-Qahtani','Al-Ghamdi','Al-Zahrani','Al-Shehri','Al-Mutairi'],
    [['Riyadh',24.71,46.68],['Jeddah',21.49,39.19],['Dammam',26.43,50.1]]],
  ['AE', 0.6, ['Rashid','Mariam','Saeed','Aisha','Hamdan','Latifa','Majid','Shamma'],
    ['Al Mansoori','Al Nuaimi','Al Ketbi','Al Shamsi','Al Suwaidi','Al Mazrouei'],
    [['Dubai',25.2,55.27],['Abu Dhabi',24.45,54.38]]],
];
const CC = new Map(COUNTRIES.map(c => [c[0], c]));

const HANDLE_A = ['quiet','rapid','silent','lucky','clever','sneaky','frosty','cosmic','lazy','mighty','tiny','sharp','dark','golden','neon','swift','wild','calm','salty','sleepy','crimson','misty','iron','velvet','pixel','tactical','sly','zen','turbo','minty'];
const HANDLE_N = ['knight','rook','pawn','queen','fox','otter','gambit','castle','falcon','tiger','comet','mango','panda','raven','wolf','owl','orbit','puck','lynx','badger','koala','penguin','shark','fork','pin','tempo','zugzwang','endgame','storm','spark'];
const PERSONA_A = ['laid-back','competitive','chatty','focused','friendly','late-night','weekend','methodical','aggressive','patient','cheerful','dry-humoured','curious','stubborn','easygoing'];
const PERSONA_R = ['student','software developer','nurse','teacher','retired engineer','barista','grad student','designer','accountant','high schooler','club chess player','shift worker','musician','parent of two','lawyer'];
const PERSONA_L = ['loves knight forks','plays fast and loose','hates losing the queen','likes long diagonal shots','grinds endgames','experiments with boosts','studies openings','talks a little trash, nicely','is learning the angles','trusts rooks above all','plays between classes','likes quiet positional games','goes for early attacks','is on a winning streak lately','always says glhf'];

const AVATAR_COUNT = 38; // matches the avatar list in server/auth.js
const GEO_COL = ['amber','teal','emerald','sky','crimson','violet','gold','cyan','steel','indigo','bronze','rose','obsidian','solar','jade','coral'];
const GEO_SHAPE = ['hex','circle','shield','diamond','star','prism','crown','orbit','octagon','lotus','crest','spire','eclipse','nova'];
const KITS = ['classic','neon_grid','stained_glass','clockwork','biolume','origami'];

// names used by the test suite and the practice bot; the pool never generates them
const RESERVED = new Set(['alice','bob','carol','ann','ben','mallory','admin','practice-bot','practice-bot-rt','challenger1','profview',
  'ptwinner','ptloser','regular1','claimtest','bot-test-rt']);

const POOL_SEED = 0xC2C0FFEE;
const POOL_SIZE = 1800;
const REF = Date.UTC(2026, 10, 20); // join dates are counted back from here

function mulberry32(a){
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function hash(...parts){
  let h = 2166136261;
  const s = parts.join('|');
  for (let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
const pick = (rng, a) => a[Math.floor(rng() * a.length) % a.length];
const clean = s => s.replace(/['\s-]/g, '');
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
function gauss(rng){ let u = 0, v = 0; while (!u) u = rng(); while (!v) v = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

function makeUsername(rng, first, last, cc){
  const f = clean(first), l = clean(last), fl = f.toLowerCase(), ll = l.toLowerCase();
  const yy = String(80 + Math.floor(rng() * 26)).slice(-2).padStart(2, '0');
  const n = 1 + Math.floor(rng() * 99);
  const r = rng();
  if (r < 0.13) return `${fl}_${ll[0]}`;
  if (r < 0.24) return `${f}${l}${rng() < 0.6 ? yy : ''}`;
  if (r < 0.31) return `${fl}.${ll}`;
  if (r < 0.40) return `${fl}${String.fromCharCode(97 + Math.floor(rng() * 26))}${ll}`;
  if (r < 0.49) return `${pick(rng, HANDLE_A)}${pick(rng, HANDLE_N)}_${cc.toLowerCase()}`;
  if (r < 0.57) return `${fl}${ll}`;
  if (r < 0.64) return `${ll}_${fl}`;
  if (r < 0.72) return `${fl}${n}`;
  if (r < 0.78) return `${fl}_${pick(rng, ['plays','chess','c2','gg','moves','x'])}`;
  if (r < 0.84) return `${f}_${l}`;
  if (r < 0.92) return `${pick(rng, HANDLE_A)}${cap(pick(rng, HANDLE_N))}${rng() < 0.5 ? n : ''}`;
  if (r < 0.96) return `${fl[0]}${ll}${rng() < 0.5 ? yy : ''}`;
  return `${pick(rng, HANDLE_N)}${pick(rng, ['master','lord','enjoyer','fan','pusher'])}${rng() < 0.5 ? n : ''}`;
}

let POOL = null, BY_NAME = null;
function buildPool(){
  const rng = mulberry32(POOL_SEED);
  const total = COUNTRIES.reduce((s, c) => s + c[1], 0);
  const out = [], seen = new Set();
  let guard = 0;
  while (out.length < POOL_SIZE && guard++ < POOL_SIZE * 6){
    let x = rng() * total, c = COUNTRIES[0];
    for (const k of COUNTRIES){ x -= k[1]; if (x <= 0){ c = k; break; } }
    const [cc, , firsts, lasts] = c;
    const first = pick(rng, firsts), last = pick(rng, lasts);
    let username = makeUsername(rng, first, last, cc).replace(/[^A-Za-z0-9_.-]/g, '');
    if (username.length > 20) username = username.slice(0, 20);
    const key = username.toLowerCase();
    if (username.length < 4 || key[0] === 'b' || key.startsWith('guest') || key.includes('bot') || RESERVED.has(key) || seen.has(key)) continue;
    seen.add(key);
    // ratings: roughly normal around 1250, 700..2300
    const tail = rng() < 0.04 ? 250 + rng() * 300 : 0; // a few strong regulars at the top
    const base = Math.round(Math.min(2300, Math.max(700, 1250 + 230 * gauss(rng) + tail)));
    const rt = Math.round(Math.min(2300, Math.max(700, base + 70 * gauss(rng))));
    const mode = rng() < 0.56 ? 'turns' : 'realtime';
    const days = 4 + Math.floor(Math.pow(rng(), 1.4) * 560);
    const activity = 0.15 + rng() * 2.2 + (base - 700) / 1600;
    const gamesMain = Math.max(3, Math.round(days * activity * (0.5 + rng())));
    const gamesOther = Math.round(gamesMain * (0.1 + rng() * 0.5));
    const avatar = rng() < 0.82 ? 'avatar-' + Math.floor(rng() * AVATAR_COUNT) : `geo:${pick(rng, GEO_COL)}:${pick(rng, GEO_SHAPE)}`;
    const kit = rng() < 0.72 ? 'classic' : pick(rng, KITS.slice(1));
    const city = pick(rng, c[4]);
    out.push({
      username, country: cc, city: city[0], avatar, kit,
      elo_turns: base, elo_realtime: rt, mode,
      games_turns: mode === 'turns' ? gamesMain : gamesOther,
      games_realtime: mode === 'turns' ? gamesOther : gamesMain,
      joined: REF - days * 864e5 - Math.floor(rng() * 864e5),
      points: 150 + Math.round((gamesMain + gamesOther) * (9 + rng() * 8)),
      persona: `${pick(rng, PERSONA_A)} ${pick(rng, PERSONA_R)} from ${city[0]} who ${pick(rng, PERSONA_L)}`,
    });
  }
  POOL = out;
  BY_NAME = new Map(out.map(p => [p.username.toLowerCase(), p]));
}
// One switch for the whole simulated community: SIMULATED_PLAYERS=off (or 0, false, no) in the server's environment
// empties the pool, so nobody is matched with, shown as online, listed or created from it. Read on every call, so a
// restart with the variable set is all it takes.
function enabled(){ return !/^(0|off|false|no)$/i.test(String(process.env.SIMULATED_PLAYERS || '').trim()); }
function pool(){ if (!enabled()) return []; if (!POOL) buildPool(); return POOL; }
function find(name){ if (!enabled()) return null; pool(); return BY_NAME.get(String(name || '').toLowerCase()) || null; }

const levelFor = elo => elo < 1050 ? 'easy' : elo < 1400 ? 'normal' : elo < 1750 ? 'hard' : 'master';
const TIER = { easy: 'casual', normal: 'club', hard: 'strong club', master: 'expert' };
// what the chat module needs to speak as this player
function chatPersona(p, elo){
  const lvl = levelFor(elo ?? p.elo_turns);
  return { username: p.username, tier: TIER[lvl], skill: lvl, persona: p.persona };
}

// ---- database rows, created on first use ----
function ensurePlayer(db, p){
  if (!p || !enabled()) return null;
  const row = db.prepare('SELECT * FROM users WHERE username = ?').get(p.username);
  if (row) return row.is_bot ? row : null; // a real account took this name first: leave it alone
  db.prepare(`INSERT INTO users (username, pass_hash, is_admin, is_bot, is_guest, created_at, elo_turns, elo_realtime, games_turns, games_realtime,
    country, avatar, points, equipped_kit, owned_kits) VALUES (?, '!pool', 0, 1, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    p.username, p.joined, p.elo_turns, p.elo_realtime, p.games_turns, p.games_realtime, p.country, p.avatar, p.points, p.kit,
    JSON.stringify(p.kit === 'classic' ? ['classic'] : ['classic', p.kit]));
  return db.prepare('SELECT * FROM users WHERE username = ?').get(p.username);
}
// a DB row for this name: an existing account, or a pool player created now
function lookupUser(db, name){
  if (typeof name !== 'string') return null;
  return db.prepare('SELECT * FROM users WHERE username = ?').get(name) || ensurePlayer(db, find(name));
}
// rating drifts a little each time a pool player sits down, but stays near their base
function refreshRating(db, row, mode, rng = Math.random){
  const p = find(row.username);
  if (!p) return row;
  const col = mode === 'turns' ? 'elo_turns' : 'elo_realtime';
  const v = Math.round(p[col] + (rng() * 2 - 1) * 25);
  db.prepare(`UPDATE users SET ${col} = ? WHERE id = ?`).run(v, row.id);
  return db.prepare('SELECT * FROM users WHERE id = ?').get(row.id);
}

// Pick an opponent for a waiting player: a pool player near their rating (±120), not busy.
function pickOpponent(db, mode, elo, busy = () => false, rng = Math.random){
  const col = mode === 'turns' ? 'elo_turns' : 'elo_realtime';
  const all = pool();
  let near = all.filter(p => Math.abs(p[col] - elo) <= 120);
  if (near.length < 5) near = all.slice().sort((a, b) => Math.abs(a[col] - elo) - Math.abs(b[col] - elo)).slice(0, 40);
  for (let tries = 0; tries < 30 && near.length; tries++){
    const i = Math.floor(rng() * near.length), p = near[i];
    near.splice(i, 1);
    if (p.mode !== mode && rng() < 0.35) continue; // mostly people who prefer this mode
    const row = ensurePlayer(db, p);
    if (!row || busy(row.id)) continue;
    return refreshRating(db, row, mode, rng);
  }
  return null;
}

// ---- online now & live games, in deterministic time buckets ----
const ONLINE_SLOTS = 24, SLOT_MS = 4 * 60 * 1000;
function onlineSample(t = Date.now()){
  const all = pool(), out = [], seen = new Set();
  if (!all.length) return out;
  for (let k = 0; k < ONLINE_SLOTS; k++){
    // each slot changes on its own schedule, so the list rotates a few names at a time
    const b = Math.floor((t + k * (SLOT_MS / ONLINE_SLOTS)) / SLOT_MS);
    let i = Math.floor(hash('on', k, b) * all.length), n = 0;
    while (seen.has(i) && n++ < 50) i = (i + 1) % all.length;
    seen.add(i);
    out.push(all[i]);
  }
  return out;
}
function jitterElo(p, mode, t){ const b = Math.floor(t / SLOT_MS); return Math.round(p[mode === 'turns' ? 'elo_turns' : 'elo_realtime'] + (hash('j', p.username, b) * 2 - 1) * 25); }

function place(cc, salt){
  const c = CC.get(cc);
  if (!c) return null;
  const city = c[4][Math.floor(hash('city', salt) * c[4].length)];
  return { city: city[0], lat: +(city[1] + (hash('la', salt) - 0.5) * 1.6).toFixed(2), lon: +(city[2] + (hash('lo', salt) - 0.5) * 1.6).toFixed(2) };
}

// Games are laid out in time lanes: each lane runs one game after another, each 3-14 minutes long with short gaps,
// so the set changes smoothly. The number of busy lanes follows the time of day.
function liveGames(t = Date.now()){
  const all = pool(), out = [];
  if (!all.length) return out;
  const phase = ((t / 1000 % 86400) / 86400) * Math.PI * 2 - 1.1;
  const active = Math.round(128 + 36 * Math.sin(phase)); // 92..164 lanes in use: about 60-150 games
  for (let lane = 0; lane < active; lane++){
    // fixed-length slots per lane, offset per lane; a game fills part of its slot
    const len = (6 + hash('len', lane) * 8) * 60000, off = hash('off', lane) * len;
    const slot = Math.floor((t + off) / len), into = (t + off) - slot * len;
    const dur = len * (0.72 + hash('dur', lane, slot) * 0.26);
    if (into > dur) continue; // between games
    const a = all[Math.floor(hash('a', lane, slot) * all.length)];
    const mode = hash('m', lane, slot) < 0.55 ? 'turns' : 'realtime';
    const col = mode === 'turns' ? 'elo_turns' : 'elo_realtime';
    // usually someone near their rating, often from the same region
    let b = null;
    for (let k = 0; k < 12 && !b; k++){
      const c = all[Math.floor(hash('b', lane, slot, k) * all.length)];
      if (c !== a && Math.abs(c[col] - a[col]) < 160 + k * 30) b = c;
    }
    if (!b) continue;
    const pa = place(a.country, a.username), pb = place(b.country, b.username);
    if (!pa || !pb) continue;
    out.push({
      id: `${lane}-${slot}`, mode, started: Math.round(t - into),
      a: { username: a.username, country: a.country, elo: jitterElo(a, mode, t), lat: pa.lat, lon: pa.lon },
      b: { username: b.username, country: b.country, elo: jitterElo(b, mode, t), lat: pb.lat, lon: pb.lon },
    });
  }
  return out;
}

// Earlier games for a pool player's profile, made up the same way every time: in each hour of the past they finished
// a game with some chance (busier players more often), against someone near their rating, mostly in the mode they
// prefer, won or lost by the Elo odds. The schedule is fixed in absolute time, so a game that ended 2 hours ago reads
// "3 hours ago" an hour later. They are not stored and have no moves, so they have no id and can't be reviewed.
function pastGames(p, t = Date.now(), n = 12){
  if (!p) return [];
  const out = [], all = pool(), u = p.username;
  const rate = Math.min(0.6, Math.max(0.08, (p.games_turns + p.games_realtime) / Math.max(1, (REF - p.joined) / 36e5)));
  for (let h = Math.floor(t / 36e5); out.length < n && h > Math.floor(t / 36e5) - 24 * 45; h--){
    if (hash('g', u, h) >= rate) continue;
    const end = Math.round((h + hash('ge', u, h)) * 36e5);
    if (end > t || end < p.joined) continue;
    const mode = hash('pm', u, h) < (p.mode === 'turns' ? 0.75 : 0.25) ? 'turns' : 'realtime';
    const col = mode === 'turns' ? 'elo_turns' : 'elo_realtime';
    const me = Math.round(p[col] + (hash('pe', u, h) * 2 - 1) * 25);
    let o = null;
    for (let j = 0; j < 12 && !o; j++){
      const c = all[Math.floor(hash('po', u, h, j) * all.length)];
      if (c !== p && Math.abs(c[col] - me) < 140 + j * 30) o = c;
    }
    if (!o) continue;
    const them = Math.round(o[col] + (hash('pt', u, h) * 2 - 1) * 25);
    const exp = 1 / (1 + Math.pow(10, (them - me) / 400)), roll = hash('pr', u, h);
    const score = roll < 0.04 ? 0.5 : roll < 0.04 + 0.96 * exp ? 1 : 0;
    const d = Math.round(16 * (score - exp));
    const white = hash('pw', u, h) < 0.5;
    const a = { username: u, elo_before: me, elo_after: me + d }, b = { username: o.username, elo_before: them, elo_after: them - d };
    const len = (mode === 'turns' ? 6 + hash('pl', u, h) * 14 : 3 + hash('pl', u, h) * 6) * 60000;
    out.push({ id: null, mode, winner: score === 0.5 ? 'draw' : (score === 1) === white ? 'w' : 'b', reason: null, rules_version: null,
      move_count: null, white: white ? a : b, black: white ? b : a, started_at: Math.round(end - len), ended_at: end,
      reviewable: false, rated: true });
  }
  return out;
}

module.exports = {
  COUNTRIES, enabled, pool, find, levelFor, chatPersona, ensurePlayer, lookupUser, refreshRating, pickOpponent,
  onlineSample, liveGames, pastGames, jitterElo, place, hash, POOL_SIZE,
};
