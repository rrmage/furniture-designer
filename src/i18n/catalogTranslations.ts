import type { LocaleCode } from './types';

type CatalogNameMap = Partial<Record<LocaleCode, string>>;

const CATALOG_ITEM_NAMES: Record<string, CatalogNameMap> = {
  // Doors, Windows & Walls
  'Interior Door': { ru: 'Межкомнатная дверь', uk: 'Міжкімнатні двері', de: 'Zimmertür', es: 'Puerta interior', fr: 'Porte intérieure', it: 'Porta interna', pt: 'Porta interna', zh: '室内门', ja: '室内ドア' },
  'Double Door': { ru: 'Двустворчатая дверь', uk: 'Двостулкові двері', de: 'Doppeltür', es: 'Puerta doble', fr: 'Double porte', it: 'Doppia porta', pt: 'Porta dupla', zh: '双开门', ja: '両開きドア' },
  'Sliding Door': { ru: 'Раздвижная дверь', uk: 'Розсувні двері', de: 'Schiebetür', es: 'Puerta corredera', fr: 'Porte coulissante', it: 'Porta scorrevole', pt: 'Porta de correr', zh: '推拉门', ja: '引き戸' },
  'Archway / Opening': { ru: 'Арка / Проём', uk: 'Арка / Проріз', de: 'Durchgang / Bogen', es: 'Arco / Abertura', fr: 'Arche / Ouverture', it: 'Arco / Apertura', pt: 'Arco / Abertura', zh: '拱门 / 门洞', ja: 'アーチ / 開口部' },
  'Window': { ru: 'Окно', uk: 'Вікно', de: 'Fenster', es: 'Ventana', fr: 'Fenêtre', it: 'Finestra', pt: 'Janela', zh: '窗户', ja: '窓' },
  'Panoramic Window': { ru: 'Панорамное окно', uk: 'Панорамне вікно', de: 'Panoramafenster', es: 'Ventanal panorámico', fr: 'Baie vitrée', it: 'Finestra panoramica', pt: 'Janela panorâmica', zh: '全景落地窗', ja: 'パノラマ窓' },
  'Partition Wall': { ru: 'Перегородка', uk: 'Перегородка', de: 'Trennwand', es: 'Tabique', fr: 'Cloison', it: 'Parete divisoria', pt: 'Divisória', zh: '隔断墙', ja: '間仕切り壁' },
  'Half Wall': { ru: 'Полустена', uk: 'Напівстіна', de: 'Halbhohe Wand', es: 'Muro bajo', fr: 'Demi-mur', it: 'Mezza parete', pt: 'Meia parede', zh: '半高隔墙', ja: '腰壁' },
  'Glass Loft Wall': { ru: 'Стеклянная лофт-стена', uk: 'Скляна лофт-стіна', de: 'Loft-Glaswand', es: 'Mampara loft', fr: 'Verrière loft', it: 'Vetrata loft', pt: 'Divisória de vidro', zh: '玻璃隔断', ja: 'ガラス間仕切り' },
  'Slat Divider': { ru: 'Реечная перегородка', uk: 'Рейкова перегородка', de: 'Lamellentrennwand', es: 'Celosía de madera', fr: 'Claustra bois', it: 'Divisorio a doghe', pt: 'Painel ripado', zh: '木格栅隔断', ja: 'ルーバー間仕切り' },

  // Seating
  'Sofa': { ru: 'Диван', uk: 'Диван', de: 'Sofa', es: 'Sofá', fr: 'Canapé', it: 'Divano', pt: 'Sofá', zh: '三人沙发', ja: 'ソファ' },
  'Loveseat': { ru: 'Компактный диван', uk: 'Двомісний диван', de: 'Zweisitzer-Sofa', es: 'Sofá de 2 plazas', fr: 'Canapé 2 places', it: 'Divano 2 posti', pt: 'Sofá 2 lugares', zh: '双人沙发', ja: '2人掛けソファ' },
  'Corner Sofa': { ru: 'Угловой диван', uk: 'Кутовий диван', de: 'Ecksofa', es: 'Sofá esquinero', fr: 'Canapé d’angle', it: 'Divano ad angolo', pt: 'Sofá de canto', zh: '转角沙发', ja: 'コーナーソファ' },
  'Chaise Lounge': { ru: 'Кушетка / Шезлонг', uk: 'Кушетка / Шезлонг', de: 'Chaiselongue', es: 'Chaisse longue', fr: 'Méridienne', it: 'Chaise longue', pt: 'Chaise longue', zh: '贵妃榻', ja: 'カウチ' },
  'Armchair': { ru: 'Кресло', uk: 'Крісло', de: 'Sessel', es: 'Sillón', fr: 'Fauteuil', it: 'Poltrona', pt: 'Poltrona', zh: '单人扶手椅', ja: 'アームチェア' },
  'Lounge Chair': { ru: 'Лаунж-кресло', uk: 'Лаунж-крісло', de: 'Loungesessel', es: 'Butaca lounge', fr: 'Fauteuil lounge', it: 'Poltrona lounge', pt: 'Poltrona lounge', zh: '休闲椅', ja: 'ラウンジチェア' },
  'Chair': { ru: 'Стул', uk: 'Стілець', de: 'Stuhl', es: 'Silla', fr: 'Chaise', it: 'Sedia', pt: 'Cadeira', zh: '餐椅', ja: 'チェア' },
  'Office Chair': { ru: 'Офисное кресло', uk: 'Офісне крісло', de: 'Bürostuhl', es: 'Silla de oficina', fr: 'Chaise de bureau', it: 'Sedia da ufficio', pt: 'Cadeira de escritório', zh: '办公转椅', ja: 'オフィスチェア' },
  'Bar Stool': { ru: 'Барный стул', uk: 'Барний стілець', de: 'Barhocker', es: 'Taburete de bar', fr: 'Tabouret de bar', it: 'Sgabello bar', pt: 'Banqueta', zh: '吧台椅', ja: 'バースツール' },
  'Stool': { ru: 'Табурет', uk: 'Табурет', de: 'Hocker', es: 'Taburete', fr: 'Tabouret', it: 'Sgabello', pt: 'Banco', zh: '圆凳', ja: 'スツール' },
  'Bench': { ru: 'Скамья / Банкетка', uk: 'Лавка / Банкетка', de: 'Sitzbank', es: 'Banco', fr: 'Banc', it: 'Panca', pt: 'Banco longo', zh: '长凳', ja: 'ベンチ' },
  'Ottoman Bench': { ru: 'Мягкая банкетка', uk: 'М’яка банкетка', de: 'Polsterbank', es: 'Banco tapizado', fr: 'Bout de lit', it: 'Panca imbottita', pt: 'Recamier', zh: '软包床尾凳', ja: 'オットマンベンチ' },
  'Pouf': { ru: 'Пуф', uk: 'Пуф', de: 'Puff', es: 'Puf', fr: 'Pouf', it: 'Pouf', pt: 'Pufe', zh: '脚凳 / 蒲团', ja: 'プフ' },

  // Tables
  'Dining Table': { ru: 'Обеденный стол', uk: 'Обідній стіл', de: 'Esstisch', es: 'Mesa de comedor', fr: 'Table à manger', it: 'Tavolo da pranzo', pt: 'Mesa de jantar', zh: '餐桌', ja: 'ダイニングテーブル' },
  'Oval Dining Table': { ru: 'Овальный стол', uk: 'Овальний стіл', de: 'Ovaler Esstisch', es: 'Mesa ovalada', fr: 'Table ovale', it: 'Tavolo ovale', pt: 'Mesa oval', zh: '椭圆餐桌', ja: '楕円ダイニングテーブル' },
  'Round Table': { ru: 'Круглый стол', uk: 'Круглий стіл', de: 'Runder Tisch', es: 'Mesa redonda', fr: 'Table ronde', it: 'Tavolo rotondo', pt: 'Mesa redonda', zh: '圆桌', ja: '丸テーブル' },
  'Coffee Table': { ru: 'Журнальный столик', uk: 'Журнальний столик', de: 'Couchtisch', es: 'Mesa de centro', fr: 'Table basse', it: 'Tavolino da salotto', pt: 'Mesa de centro', zh: '茶几', ja: 'コーヒーテーブル' },
  'Nesting Tables': { ru: 'Комплект столиков', uk: 'Набір столиків', de: 'Satztische', es: 'Mesas nido', fr: 'Tables gigognes', it: 'Tavolini nidificati', pt: 'Mesas de apoio', zh: '子母茶几', ja: 'ネストテーブル' },
  'Desk': { ru: 'Письменный стол', uk: 'Письмовий стіл', de: 'Schreibtisch', es: 'Escritorio', fr: 'Bureau', it: 'Scrivania', pt: 'Escrivaninha', zh: '书桌', ja: 'デスク' },
  'L-Shaped Desk': { ru: 'Угловой стол', uk: 'Кутовий стіл', de: 'Eckschreibtisch', es: 'Escritorio en L', fr: 'Bureau d’angle', it: 'Scrivania ad angolo', pt: 'Mesa em L', zh: 'L型转角书桌', ja: 'L字デスク' },
  'Bar Table': { ru: 'Барный стол', uk: 'Барний стіл', de: 'Bartisch', es: 'Mesa alta de bar', fr: 'Table haute', it: 'Tavolo bar', pt: 'Mesa bistrô', zh: '吧台桌', ja: 'バーテーブル' },
  'Console Table': { ru: 'Консольный столик', uk: 'Консольний столик', de: 'Konsolentisch', es: 'Consola', fr: 'Console', it: 'Consolle', pt: 'Aparador fino', zh: '玄关条案', ja: 'コンソールテーブル' },
  'Vanity Table': { ru: 'Туалетный столик', uk: 'Туалетний столик', de: 'Schminktisch', es: 'Tocador', fr: 'Coiffeuse', it: 'Toeletta', pt: 'Penteadeira', zh: '梳妆台', ja: 'ドレッサー' },
  'Nightstand': { ru: 'Прикроватная тумба', uk: 'Приліжкова тумба', de: 'Nachttisch', es: 'Mesita de noche', fr: 'Table de chevet', it: 'Comodino', pt: 'Mesa de cabeceira', zh: '床头柜', ja: 'ナイトテーブル' },
  'Side Table': { ru: 'Приставной столик', uk: 'Приставний столик', de: 'Beistelltisch', es: 'Mesa auxiliar', fr: 'Guéridon', it: 'Tavolino', pt: 'Mesa lateral', zh: '边几', ja: 'サイドテーブル' },

  // Storage
  'Bookshelf': { ru: 'Книжный шкаф', uk: 'Книжкова шафа', de: 'Bücherregal', es: 'Estantería', fr: 'Bibliothèque', it: 'Libreria', pt: 'Estante', zh: '书架', ja: '本棚' },
  'Cube Shelving': { ru: 'Стеллаж с ячейками', uk: 'Стелаж з комірками', de: 'Würfelregal', es: 'Estantería cúbica', fr: 'Étagère à cases', it: 'Scaffale a cubi', pt: 'Nicho organizador', zh: '格子收纳架', ja: 'キューブシェルフ' },
  'Wardrobe': { ru: 'Шкаф для одежды', uk: 'Шафа для одягу', de: 'Kleiderschrank', es: 'Armario', fr: 'Armoire', it: 'Armadio', pt: 'Guarda-roupa', zh: '双门衣柜', ja: 'ワードローブ' },
  'Sliding Wardrobe': { ru: 'Шкаф-купе', uk: 'Шафа-купе', de: 'Schwebetürenschrank', es: 'Armario corredero', fr: 'Armoire coulissante', it: 'Armadio scorrevole', pt: 'Armário de correr', zh: '推拉门衣柜', ja: '引き戸クローゼット' },
  'Glass Vitrine': { ru: 'Витрина со стеклом', uk: 'Вітрина зі склом', de: 'Glasvitrine', es: 'Vitrina de cristal', fr: 'Vitrine vitrée', it: 'Vetrina', pt: 'Cristaleira', zh: '玻璃展示柜', ja: 'ガラスキャビネット' },
  'Cabinet': { ru: 'Тумба', uk: 'Тумба', de: 'Schrank', es: 'Gabinete', fr: 'Meuble bas', it: 'Mobiletto', pt: 'Armário baixo', zh: '矮柜', ja: 'キャビネット' },
  'TV Stand': { ru: 'ТВ-тумба', uk: 'ТВ-тумба', de: 'TV-Lowboard', es: 'Mueble de TV', fr: 'Meuble TV', it: 'Porta TV', pt: 'Rack para TV', zh: '电视柜', ja: 'テレビボード' },
  'Dresser': { ru: 'Комод', uk: 'Комод', de: 'Kommode', es: 'Cómoda', fr: 'Commode', it: 'Cassettiera', pt: 'Cômoda', zh: '斗柜', ja: 'チェスト' },
  'Sideboard': { ru: 'Буфет / Сервант', uk: 'Буфет / Сервант', de: 'Sideboard', es: 'Aparador', fr: 'Buffet', it: 'Madia', pt: 'Buffet', zh: '餐边柜', ja: 'サイドボード' },
  'Shoe Cabinet': { ru: 'Обувница', uk: 'Тумба для взуття', de: 'Schuhschrank', es: 'Zapatero', fr: 'Meuble à chaussures', it: 'Scarpiera', pt: 'Sapateira', zh: '鞋柜', ja: 'シューズラック' },
  'Coat Stand': { ru: 'Вешалка-стойка', uk: 'Вішалка-стійка', de: 'Garderobenständer', es: 'Perchero de pie', fr: 'Porte-manteau', it: 'Appendiabiti', pt: 'Cabideiro de chão', zh: '落地衣帽架', ja: 'コートハンガー' },

  // Beds
  'Single Bed': { ru: 'Односпальная кровать', uk: 'Односпальне ліжко', de: 'Einzelbett', es: 'Cama individual', fr: 'Lit simple', it: 'Letto singolo', pt: 'Cama de solteiro', zh: '单人床', ja: 'シングルベッド' },
  'Double Bed': { ru: 'Двуспальная кровать', uk: 'Двоспальне ліжко', de: 'Doppelbett', es: 'Cama doble', fr: 'Lit double', it: 'Letto matrimoniale', pt: 'Cama de casal', zh: '双人床', ja: 'ダブルベッド' },
  'King Bed': { ru: 'Кровать King-size', uk: 'Ліжко King-size', de: 'King-Size-Bett', es: 'Cama King', fr: 'Lit King Size', it: 'Letto King', pt: 'Cama King', zh: '特大号双人床', ja: 'キングベッド' },
  'Canopy Bed': { ru: 'Кровать с балдахином', uk: 'Ліжко з балдахіном', de: 'Himmelbett', es: 'Cama con dosel', fr: 'Lit à baldaquin', it: 'Letto a baldacchino', pt: 'Cama dossel', zh: '四柱架子床', ja: '天蓋付きベッド' },
  'Bunk Bed': { ru: 'Двухъярусная кровать', uk: 'Двоярусне ліжко', de: 'Etagenbett', es: 'Litera', fr: 'Lit superposé', it: 'Letto a castello', pt: 'Beliche', zh: '上下铺', ja: '二段ベッド' },
  'Daybed': { ru: 'Кровать-софа', uk: 'Ліжко-софа', de: 'Tagesbett', es: 'Diván cama', fr: 'Lit de jour', it: 'Divano letto', pt: 'Sofá-cama dia', zh: '坐卧两用床', ja: 'デイベッド' },
  'Sofa Bed': { ru: 'Раскладной диван', uk: 'Розкладний диван', de: 'Schlafsofa', es: 'Sofá cama', fr: 'Canapé-lit', it: 'Divano letto', pt: 'Sofá-cama', zh: '沙发床', ja: 'ソファベッド' },
  'Baby Crib': { ru: 'Детская кроватка', uk: 'Дитяче ліжечко', de: 'Kinderbett', es: 'Cuna', fr: 'Lit bébé', it: 'Culla', pt: 'Berço', zh: '婴儿床', ja: 'ベビーベッド' },

  // Kitchen
  'Kitchen Base Cabinet': { ru: 'Кухонный модуль', uk: 'Кухонний модуль', de: 'Küchenunterschrank', es: 'Módulo de cocina', fr: 'Meuble de cuisine', it: 'Base cucina', pt: 'Balcão de cozinha', zh: '厨房地柜', ja: 'キッチンキャビネット' },
  'Kitchen Sink Unit': { ru: 'Мойка с тумбой', uk: 'Мийка з тумбою', de: 'Spülenschrank', es: 'Fregadero', fr: 'Meuble évier', it: 'Lavello cucina', pt: 'Pia de cozinha', zh: '水槽柜', ja: 'シンク台' },
  'Stove & Oven': { ru: 'Плита с духовкой', uk: 'Плита з духовкою', de: 'Herd & Backofen', es: 'Cocina y horno', fr: 'Cuisinière', it: 'Cucina e forno', pt: 'Fogão', zh: '燃气灶烤箱', ja: 'コンロ・オーブン' },
  'Refrigerator': { ru: 'Холодильник', uk: 'Холодильник', de: 'Kühlschrank', es: 'Refrigerador', fr: 'Réfrigérateur', it: 'Frigorifero', pt: 'Geladeira', zh: '对开门冰箱', ja: '冷蔵庫' },
  'Dishwasher': { ru: 'Посудомоечная машина', uk: 'Посудомийна машина', de: 'Geschirrspüler', es: 'Lavavajillas', fr: 'Lave-vaisselle', it: 'Lavastoviglie', pt: 'Lava-louças', zh: '洗碗机', ja: '食洗機' },
  'Kitchen Island': { ru: 'Кухонный остров', uk: 'Кухонний острів', de: 'Kücheninsel', es: 'Isla de cocina', fr: 'Îlot central', it: 'Isola cucina', pt: 'Ilha de cozinha', zh: '厨房中岛台', ja: 'キッチンアイランド' },
  'Coffee Bar Cabinet': { ru: 'Кофейная станция', uk: 'Кавова станція', de: 'Kaffeebar', es: 'Estación de café', fr: 'Coin café', it: 'Angolo caffè', pt: 'Cantinho do café', zh: '咖啡吧台柜', ja: 'コーヒーバー' },
  'Wine Rack Cabinet': { ru: 'Винный шкаф', uk: 'Винна шафа', de: 'Weinregal', es: 'Botellero', fr: 'Casier à vin', it: 'Portabottiglie', pt: 'Adega', zh: '酒柜', ja: 'ワインラック' },

  // Bathroom
  'Bathtub': { ru: 'Ванна', uk: 'Ванна', de: 'Badewanne', es: 'Bañera', fr: 'Baignoire', it: 'Vasca da bagno', pt: 'Banheira', zh: '浴缸', ja: 'バスタブ' },
  'Walk-In Shower': { ru: 'Душевая кабина', uk: 'Душова кабіна', de: 'Duschkabine', es: 'Ducha', fr: 'Cabine de douche', it: 'Box doccia', pt: 'Box de chuveiro', zh: '淋浴房', ja: 'シャワーブース' },
  'Bathroom Vanity': { ru: 'Тумба с раковиной', uk: 'Тумба з раковиною', de: 'Waschtisch', es: 'Lavabo con mueble', fr: 'Meuble vasque', it: 'Mobile bagno', pt: 'Gabinete de banheiro', zh: '浴室柜', ja: '洗面化粧台' },
  'Toilet': { ru: 'Унитаз', uk: 'Унітаз', de: 'WC / Toilette', es: 'Inodoro', fr: 'Toilettes', it: 'WC', pt: 'Vaso sanitário', zh: '坐便器', ja: 'トイレ' },
  'Washing Machine': { ru: 'Стиральная машина', uk: 'Пральна машина', de: 'Waschmaschine', es: 'Lavadora', fr: 'Lave-linge', it: 'Lavatrice', pt: 'Máquina de lavar', zh: '滚筒洗衣机', ja: '洗濯機' },
  'Heated Towel Rail': { ru: 'Полотенцесушитель', uk: 'Рушникосушарка', de: 'Handtuchheizkörper', es: 'Toallero eléctrico', fr: 'Sèche-serviettes', it: 'Scaldasalviette', pt: 'Toalheiro térmico', zh: '毛巾烘干架', ja: 'タオルウォーマー' },

  // Lighting
  'Floor Lamp': { ru: 'Торшер', uk: 'Торшер', de: 'Stehlampe', es: 'Lámpara de pie', fr: 'Lampadaire', it: 'Lampada da terra', pt: 'Luminária de chão', zh: '落地灯', ja: 'フロアランプ' },
  'Arc Floor Lamp': { ru: 'Дуговой торшер', uk: 'Дуговий торшер', de: 'Bogenlampe', es: 'Lámpara arco', fr: 'Lampadaire arc', it: 'Lampada ad arco', pt: 'Luminária arco', zh: '钓鱼落地灯', ja: 'アーチフロアランプ' },
  'Tripod Studio Lamp': { ru: 'Торшер-тренога', uk: 'Торшер-тринога', de: 'Stativlampe', es: 'Lámpara trípode', fr: 'Lampadaire trépied', it: 'Lampada treppiede', pt: 'Luminária tripé', zh: '三脚架落地灯', ja: '三脚フロアランプ' },
  'Table Lamp': { ru: 'Настольная лампа', uk: 'Настільна лампа', de: 'Tischlampe', es: 'Lámpara de mesa', fr: 'Lampe de table', it: 'Lampada da tavolo', pt: 'Abajur', zh: '台灯', ja: 'テーブルランプ' },
  'Chandelier': { ru: 'Люстра / Подвес', uk: 'Люстра / Підвіс', de: 'Kronleuchter', es: 'Lámpara colgante', fr: 'Lustre', it: 'Lampadario', pt: 'Lustre', zh: '吊灯', ja: 'シャンデリア' },
  'Wall Sconce': { ru: 'Настенное бра', uk: 'Настінне бра', de: 'Wandleuchte', es: 'Aplique de pared', fr: 'Applique murale', it: 'Applique', pt: 'Arandela', zh: '壁灯', ja: 'ブラケットライト' },

  // Decor
  'Rug': { ru: 'Ковёр прямоугольный', uk: 'Килим прямокутний', de: 'Teppich', es: 'Alfombra', fr: 'Tapis', it: 'Tappeto', pt: 'Tapete', zh: '矩形地毯', ja: 'ラグマット' },
  'Round Rug': { ru: 'Круглый ковёр', uk: 'Круглий килим', de: 'Runder Teppich', es: 'Alfombra redonda', fr: 'Tapis rond', it: 'Tappeto rotondo', pt: 'Tapete redondo', zh: '圆形地毯', ja: '円形ラグ' },
  'Plant': { ru: 'Комнатное растение', uk: 'Кімнатна рослина', de: 'Zimmerpflanze', es: 'Planta de interior', fr: 'Plante d’intérieur', it: 'Pianta da interno', pt: 'Planta', zh: '盆栽绿植', ja: '観葉植物' },
  'Tall Ficus': { ru: 'Высокий фикус / Дерево', uk: 'Високий фікус', de: 'Große Zimmerpflanze', es: 'Ficus alto', fr: 'Grand ficus', it: 'Ficus alto', pt: 'Árvore decorativa', zh: '大型龟背竹 / 琴叶榕', ja: '大型観葉植物' },
  'Planter Box': { ru: 'Кашпо-перегородка', uk: 'Кашпо з рослинами', de: 'Pflanzkasten', es: 'Jardinera', fr: 'Jardinière', it: 'Fioriera', pt: 'Floreira', zh: '长条花箱', ja: 'プランターボックス' },
  'Full-Length Mirror': { ru: 'Напольное зеркало', uk: 'Підлогове дзеркало', de: 'Standspiegel', es: 'Espejo de cuerpo entero', fr: 'Miroir sur pied', it: 'Specchio da terra', pt: 'Espelho de chão', zh: '全身落地镜', ja: 'スタンドミラー' },
  'Modern Fireplace': { ru: 'Камин', uk: 'Камін', de: 'Moderner Kamin', es: 'Chimenea moderna', fr: 'Cheminée', it: 'Camino moderno', pt: 'Lareira moderna', zh: '现代壁炉', ja: '暖炉' },
  'Wall-Mount TV': { ru: 'Настенный ТВ', uk: 'Настінний ТБ', de: 'Wandfernseher', es: 'TV de pared', fr: 'TV murale', it: 'TV a parete', pt: 'TV de parede', zh: '壁挂电视', ja: '壁掛けテレビ' },
  'Framed Wall Art': { ru: 'Картина в раме', uk: 'Картина в рамі', de: 'Wandbild', es: 'Cuadro enmarcado', fr: 'Tableau encadré', it: 'Quadro con cornice', pt: 'Quadro decorativo', zh: '装裱装饰画', ja: 'アートフレーム' },
  'Floor Vase': { ru: 'Напольная ваза', uk: 'Підлогова ваза', de: 'Bodenvase', es: 'Jarrón de suelo', fr: 'Vase de sol', it: 'Vaso da terra', pt: 'Vaso de chão', zh: '落地花瓶', ja: 'フロアベース' },
  'Pedestal Sculpture': { ru: 'Скульптура на подиуме', uk: 'Скульптура на подіумі', de: 'Skulptur auf Sockel', es: 'Escultura con pedestal', fr: 'Sculpture sur socle', it: 'Scultura su piedistallo', pt: 'Escultura em pedestal', zh: '底座雕塑', ja: '台座オブジェ' },
  'Upright Piano': { ru: 'Пианино', uk: 'Піаніно', de: 'Klavier', es: 'Piano vertical', fr: 'Piano droit', it: 'Pianoforte verticale', pt: 'Piano vertical', zh: '立式钢琴', ja: 'アップライトピアノ' },
  'Aquarium Cabinet': { ru: 'Аквариум с тумбой', uk: 'Акваріум з тумбою', de: 'Aquarium', es: 'Acuario con mueble', fr: 'Aquarium', it: 'Acquario', pt: 'Aquário com móvel', zh: '水族箱底柜', ja: '水槽キャビネット' },
  'Pet Lounge Bed': { ru: 'Лежанка для питомца', uk: 'Лежанка для улюбленця', de: 'Haustierbett', es: 'Cama para mascota', fr: 'Panier pour animal', it: 'Cuccia', pt: 'Cama para pet', zh: '宠物窝', ja: 'ペットベッド' },
};

export function translateCatalogItemName(locale: LocaleCode, name: string): string {
  if (locale === 'en') return name;
  return CATALOG_ITEM_NAMES[name]?.[locale] ?? name;
}
