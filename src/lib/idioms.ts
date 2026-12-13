// Idioms and abbreviations: set phrases whose meaning isn't the sum of their words ("black sheep"
// is the Ukrainian "біла ворона"), and the short forms seen everywhere (ASAP, FYI, e.g.). They
// make two starter decks (supabase/migrations/…_idioms_abbreviations.sql, built from this list)
// and the "Idioms" game (src/components/games/IdiomsGame.tsx).

export type IdiomKind = 'idiom' | 'abbr'
/** One phrase: the English, its meaning in Ukrainian, in Spanish and in plain English, and an example. */
export type Idiom = { kind: IdiomKind; en: string; uk: string; es: string; meaning: string; example: string }

type Row = [en: string, uk: string, es: string, meaning: string, example: string]

const IDIOMS: Row[] = [
  ['black sheep', 'біла ворона', 'la oveja negra', 'someone who is different from the rest of a group, often in a bad way', 'He was always the black sheep of the family.'],
  ['hothead', 'гаряча голова', 'un exaltado', 'a person who gets angry quickly and acts without thinking', "Don't be such a hothead, calm down."],
  ['a piece of cake', 'простіше простого', 'pan comido', 'something very easy', 'The test was a piece of cake.'],
  ['break the ice', 'розрядити атмосферу', 'romper el hielo', 'to make people feel relaxed at the start', 'He told a joke to break the ice.'],
  ['hit the books', 'засісти за книжки', 'ponerse a estudiar', 'to start studying hard', 'I have an exam tomorrow, so I must hit the books.'],
  ['under the weather', 'нездужати', 'estar pachucho', 'feeling a little ill', "I'm feeling a bit under the weather today."],
  ['cost an arm and a leg', 'коштувати шалених грошей', 'costar un ojo de la cara', 'to be very expensive', 'That car cost an arm and a leg.'],
  ['let the cat out of the bag', 'проговоритися', 'irse de la lengua', 'to tell a secret by mistake', 'She let the cat out of the bag about the party.'],
  ['once in a blue moon', 'раз на сто років', 'de higos a brevas', 'very rarely', 'We see each other once in a blue moon.'],
  ['the ball is in your court', 'тепер твій хід', 'la pelota está en tu tejado', "it's your turn to decide or act", "I've made my offer, the ball is in your court."],
  ['bite the bullet', 'зціпити зуби', 'hacer de tripas corazón', 'to do something hard that you have been avoiding', 'I bit the bullet and went to the dentist.'],
  ['call it a day', 'на сьогодні досить', 'dar por terminado el día', 'to stop working for the day', "We've done enough, let's call it a day."],
  ['cut corners', 'халтурити', 'hacer las cosas a medias', 'to do something badly to save time or money', "Don't cut corners on safety."],
  ['get out of hand', 'вийти з-під контролю', 'írsele de las manos', 'to become impossible to control', 'The party got out of hand.'],
  ['hang in there', 'тримайся', 'aguanta', "don't give up, keep going", 'Hang in there, it will get better.'],
  ['it is not rocket science', 'це не бозна-яка наука', 'no es física cuántica', "it's not difficult to understand", "Just press the button, it's not rocket science."],
  ['kill two birds with one stone', 'убити двох зайців', 'matar dos pájaros de un tiro', 'to do two things with one action', 'I walked to work and killed two birds with one stone.'],
  ['miss the boat', 'проґавити шанс', 'perder el tren', 'to miss an opportunity', 'Tickets sold out, we missed the boat.'],
  ['no pain, no gain', 'без праці нема й калачів', 'el que algo quiere, algo le cuesta', 'you must work hard to get results', "Training is hard, but no pain, no gain."],
  ['on the ball', 'кмітливий, у темі', 'espabilado', 'quick to understand and react', 'The new manager is really on the ball.'],
  ['pull someone’s leg', 'жартувати з когось', 'tomar el pelo', 'to joke with someone by telling them something untrue', "Relax, I'm just pulling your leg."],
  ['so far so good', 'поки що все добре', 'hasta ahora, bien', 'things are going well up to now', 'The project is new, but so far so good.'],
  ['speak of the devil', 'легкий на згадці', 'hablando del rey de Roma', 'said when someone appears just as you talk about them', 'Speak of the devil, here comes Tom!'],
  ['the last straw', 'остання крапля', 'la gota que colmó el vaso', 'the final problem that makes you lose patience', 'Being late again was the last straw.'],
  ['time flies', 'час летить', 'el tiempo vuela', 'time passes quickly', 'Time flies when you’re having fun.'],
  ['to make matters worse', 'на додачу', 'para colmo', 'making a bad situation even worse', 'It rained, and to make matters worse, I lost my umbrella.'],
  ['your guess is as good as mine', 'я знаю не більше за тебе', 'ni idea, como tú', 'I don’t know either', "Where is he? Your guess is as good as mine."],
  ['better late than never', 'краще пізно, ніж ніколи', 'más vale tarde que nunca', "it's better to do something late than not at all", 'You finished it? Better late than never.'],
  ['actions speak louder than words', 'вчинки кажуть більше за слова', 'obras son amores, que no buenas razones', 'what you do matters more than what you say', "Don't promise, act: actions speak louder than words."],
  ['add fuel to the fire', 'підливати масла у вогонь', 'echar leña al fuego', 'to make a bad situation worse', 'His comment only added fuel to the fire.'],
  ['beat around the bush', 'ходити околяса', 'andarse por las ramas', 'to avoid saying something directly', "Stop beating around the bush and tell me."],
  ['blessing in disguise', 'не було б щастя, та нещастя допомогло', 'no hay mal que por bien no venga', 'something bad that turns out to be good', 'Losing that job was a blessing in disguise.'],
  ['burn the midnight oil', 'сидіти до ночі', 'quemarse las pestañas', 'to work or study late at night', 'She burned the midnight oil before the exam.'],
  ['by the skin of your teeth', 'ледь-ледь', 'por los pelos', 'only just, by a very small margin', 'He passed the exam by the skin of his teeth.'],
  ['cry over spilt milk', 'гірко шкодувати про те, чого не повернеш', 'llorar sobre la leche derramada', 'to be upset about something that can’t be changed', "It's done, no use crying over spilt milk."],
  ['curiosity killed the cat', 'цікавій Варварі носа відірвали', 'la curiosidad mató al gato', 'being too curious can get you into trouble', "Don't open it, curiosity killed the cat."],
  ['do not put all your eggs in one basket', 'не клади всі яйця в один кошик', 'no pongas todos los huevos en la misma cesta', "don't risk everything on one plan", 'Invest in several things, don’t put all your eggs in one basket.'],
  ['every cloud has a silver lining', 'нема лиха без добра', 'no hay mal que por bien no venga', 'there is something good in every bad situation', 'I missed the bus but met an old friend: every cloud has a silver lining.'],
  ['get cold feet', 'злякатися в останню мить', 'echarse atrás', 'to become nervous and want to stop before something important', 'He got cold feet before the wedding.'],
  ['give someone the cold shoulder', 'холодно поставитися', 'hacer el vacío', 'to ignore someone on purpose', 'She gave me the cold shoulder after our argument.'],
  ['go the extra mile', 'зробити більше, ніж треба', 'dar lo mejor de uno', 'to make more effort than expected', 'Our teacher always goes the extra mile.'],
  ['in hot water', 'у халепі', 'en apuros', 'in trouble', "He's in hot water for missing the meeting."],
  ['jump on the bandwagon', 'піти за натовпом', 'subirse al carro', 'to join something because it is popular', 'Everyone jumped on the bandwagon and bought the phone.'],
  ['keep your chin up', 'не вішай носа', 'ánimo', 'stay positive in a hard situation', 'Keep your chin up, you’ll pass next time.'],
  ['let sleeping dogs lie', 'не буди лихо, поки тихо', 'mejor no meneallo', "don't bring up an old problem", 'I wanted to ask, but decided to let sleeping dogs lie.'],
  ['make a long story short', 'коротше кажучи', 'en resumidas cuentas', 'to tell only the main point', 'To make a long story short, we got married.'],
  ['on cloud nine', 'на сьомому небі', 'en el séptimo cielo', 'extremely happy', 'She was on cloud nine after the news.'],
  ['out of the blue', 'як грім серед ясного неба', 'de la nada', 'suddenly and unexpectedly', 'He called me out of the blue.'],
  ['rain cats and dogs', 'ллє як з відра', 'llover a cántaros', 'to rain very heavily', "Take an umbrella, it's raining cats and dogs."],
  ['see eye to eye', 'дивитися однаково', 'estar de acuerdo', 'to agree completely', "We don't always see eye to eye."],
  ['sit on the fence', 'сидіти на двох стільцях', 'nadar entre dos aguas', 'to avoid choosing a side', "You can't sit on the fence forever."],
  ['take it with a grain of salt', 'ставитися з пересторогою', 'tomárselo con pinzas', "don't believe it completely", 'Take his advice with a grain of salt.'],
  ['the best of both worlds', 'і вовки ситі, і кози цілі', 'lo mejor de los dos mundos', 'the advantages of two different things', 'Working from home gives me the best of both worlds.'],
  ['through thick and thin', 'і в горі, і в радості', 'en las buenas y en las malas', 'in good times and bad times', 'They stayed friends through thick and thin.'],
  ['throw in the towel', 'опустити руки', 'tirar la toalla', 'to give up', "Don't throw in the towel yet."],
  ['when pigs fly', 'коли рак на горі свисне', 'cuando las ranas críen pelo', 'never', "He'll clean his room when pigs fly."],
  ['a dime a dozen', 'хоч греблю гати', 'a patadas', 'very common and of little value', 'Shops like that are a dime a dozen.'],
  ['back to square one', 'почати все спочатку', 'volver a empezar', 'back to the beginning after a failure', 'The plan failed, so we’re back to square one.'],
  ['barking up the wrong tree', 'шукати не там', 'equivocarse de persona', 'looking for something in the wrong place, blaming the wrong person', "If you think I took it, you're barking up the wrong tree."],
  ['break a leg', 'ні пуху ні пера', 'mucha mierda', 'good luck (before a performance)', 'Break a leg tonight!'],
  ['butterflies in my stomach', 'аж у животі лоскоче', 'mariposas en el estómago', 'feeling nervous', 'I had butterflies in my stomach before the speech.'],
  ['cat got your tongue?', 'язика проковтнув?', '¿te ha comido la lengua el gato?', 'why are you not speaking?', "What's wrong, cat got your tongue?"],
  ['cool as a cucumber', 'спокійний як удав', 'más fresco que una lechuga', 'very calm, not nervous', 'She stayed cool as a cucumber in the interview.'],
  ['face the music', 'відповідати за наслідки', 'dar la cara', 'to accept the bad results of your actions', 'He broke the window and had to face the music.'],
  ['feel like a fish out of water', 'почуватися не у своїй тарілці', 'sentirse como pez fuera del agua', 'to feel uncomfortable in a new situation', 'I felt like a fish out of water at the party.'],
  ['get the ball rolling', 'зрушити справу з місця', 'poner manos a la obra', 'to start something', "Let's get the ball rolling on this project."],
  ['give someone a hand', 'допомогти', 'echar una mano', 'to help someone', 'Can you give me a hand with these boxes?'],
  ['go down in flames', 'з тріском провалитися', 'fracasar estrepitosamente', 'to fail completely', 'His plan went down in flames.'],
  ['have a sweet tooth', 'бути ласуном', 'ser goloso', 'to love sweet food', 'I have a sweet tooth, I love cake.'],
  ['hear it on the grapevine', 'сорока на хвості принесла', 'enterarse por radio macuto', 'to hear news from other people, as a rumour', 'I heard it on the grapevine that you’re moving.'],
  ['in the same boat', 'в одному човні', 'en el mismo barco', 'in the same difficult situation', "We're all in the same boat."],
  ['keep an eye on', 'приглядати', 'echar un ojo', 'to watch or look after', 'Can you keep an eye on my bag?'],
  ['know something like the back of your hand', 'знати як свої п’ять пальців', 'conocer como la palma de la mano', 'to know something very well', 'I know this city like the back of my hand.'],
  ['learn the ropes', 'увійти в курс справ', 'aprender el oficio', 'to learn how to do a job', 'It takes a month to learn the ropes.'],
  ['look before you leap', 'сім разів відміряй, один раз відріж', 'antes de que te cases mira lo que haces', 'think carefully before acting', 'Read the contract first: look before you leap.'],
  ['money does not grow on trees', 'гроші на деревах не ростуть', 'el dinero no crece en los árboles', 'money is not easy to get', "Turn off the lights, money doesn't grow on trees."],
  ['not my cup of tea', 'не моє', 'no es lo mío', 'not something I like', 'Horror films are not my cup of tea.'],
  ['off the top of my head', 'навскидку', 'así de memoria', 'without thinking carefully or checking', "Off the top of my head, I'd say twenty."],
  ['play it by ear', 'діяти за обставинами', 'improvisar sobre la marcha', 'to decide what to do as things happen', "Let's not plan, we'll play it by ear."],
  ['pull yourself together', 'візьми себе в руки', 'recomponerse', 'to calm down and control your feelings', 'Pull yourself together and try again.'],
  ['ring a bell', 'щось нагадує', 'me suena', 'to sound familiar', 'His name rings a bell.'],
  ['save for a rainy day', 'відкладати на чорний день', 'ahorrar para cuando vengan mal dadas', 'to keep money for future problems', 'I save a little for a rainy day.'],
  ['spill the beans', 'вибовкати', 'soltar la sopa', 'to tell a secret', 'Come on, spill the beans!'],
  ['steal someone’s thunder', 'перехопити славу', 'robar el protagonismo', 'to take attention or praise from someone', 'She stole my thunder by announcing it first.'],
  ['take a rain check', 'перенести на потім', 'dejarlo para otra ocasión', 'to say no now but maybe later', "I can't come tonight, can I take a rain check?"],
  ['the elephant in the room', 'проблема, про яку всі мовчать', 'el elefante en la habitación', 'an obvious problem nobody talks about', "Let's talk about the elephant in the room: money."],
  ['the tip of the iceberg', 'верхівка айсберга', 'la punta del iceberg', 'a small part of a much bigger problem', 'These errors are just the tip of the iceberg.'],
  ['to be all ears', 'уважно слухати', 'ser todo oídos', 'to listen carefully', "Tell me everything, I'm all ears."],
  ['to have a chip on your shoulder', 'носити образу', 'estar resentido', 'to be angry because you feel treated unfairly', 'He has a chip on his shoulder about his school.'],
  ['under the table', 'з-під поли', 'bajo cuerda', 'secretly and illegally (about payments)', 'He was paid under the table.'],
  ['up in the air', 'під питанням', 'en el aire', 'not decided yet', 'Our holiday plans are still up in the air.'],
  ['wild goose chase', 'марна гонитва', 'buscar una aguja en un pajar', 'a search for something that cannot be found', 'Looking for that shop was a wild goose chase.'],
  ['you can say that again', 'то правда, то правда', 'y que lo digas', 'I completely agree', "It's cold today! – You can say that again."],
  ['a penny for your thoughts', 'про що замислився?', '¿en qué piensas?', 'what are you thinking about?', "You look quiet. A penny for your thoughts?"],
  ['all bark and no bite', 'брехливий пес не кусає', 'perro ladrador, poco mordedor', 'threatening but not dangerous', "Don't worry about him, he's all bark and no bite."],
  ['as easy as pie', 'як два пальці', 'coser y cantar', 'very easy', 'Making pancakes is as easy as pie.'],
  ['blow off steam', 'випустити пару', 'desahogarse', 'to get rid of anger or stress', 'I go running to blow off steam.'],
  ['bury the hatchet', 'закопати сокиру війни', 'hacer las paces', 'to stop arguing and make peace', 'They finally buried the hatchet.'],
  ['down to earth', 'приземлений, простий', 'con los pies en la tierra', 'practical and friendly, not proud', "Despite the fame, she's very down to earth."],
  ['easier said than done', 'легше сказати, ніж зробити', 'del dicho al hecho hay mucho trecho', 'harder to do than to talk about', 'Quitting sugar is easier said than done.'],
  ['get a taste of your own medicine', 'скуштувати власних ліків', 'pagar con la misma moneda', 'to be treated the way you treat others', 'He got a taste of his own medicine.'],
  ['go back to the drawing board', 'почати з нуля', 'volver a la casilla de salida', 'to start planning again after a failure', 'It didn’t work, back to the drawing board.'],
  ['head over heels', 'по вуха закоханий', 'locamente enamorado', 'completely in love', "He's head over heels in love with her."],
  ['it takes two to tango', 'винні обоє', 'dos no pelean si uno no quiere', 'both people are responsible', "Don't blame only her, it takes two to tango."],
  ['lose your temper', 'вийти з себе', 'perder los estribos', 'to become very angry', 'He lost his temper and shouted.'],
  ['on thin ice', 'ходити по тонкій кризі', 'en la cuerda floja', 'in a risky situation', "You're on thin ice after being late again."],
  ['out of sight, out of mind', 'з очей геть, з серця вон', 'ojos que no ven, corazón que no siente', 'you forget things you don’t see', 'I hid the sweets: out of sight, out of mind.'],
  ['the early bird catches the worm', 'хто рано встає, тому Бог дає', 'a quien madruga, Dios le ayuda', 'people who start early succeed', 'Get there at eight: the early bird catches the worm.'],
  ['two heads are better than one', 'одна голова добре, а дві краще', 'cuatro ojos ven más que dos', 'two people solve problems better than one', "Let's do it together, two heads are better than one."],
  ['when in Rome, do as the Romans do', 'у чужий монастир зі своїм статутом не ходять', 'allá donde fueres, haz lo que vieres', 'follow local customs', 'They bow here. When in Rome, do as the Romans do.'],
  ['a storm in a teacup', 'буря в склянці води', 'una tormenta en un vaso de agua', 'a lot of anger about something unimportant', 'Their argument was a storm in a teacup.'],
]

const ABBREVIATIONS: Row[] = [
  ['ASAP', 'якомога швидше', 'lo antes posible', 'as soon as possible', 'Please reply ASAP.'],
  ['FYI', 'до відома', 'para tu información', 'for your information', 'FYI, the meeting moved to 3 pm.'],
  ['BTW', 'до речі', 'por cierto', 'by the way', 'BTW, did you see the new film?'],
  ['e.g.', 'наприклад', 'por ejemplo', 'for example (Latin: exempli gratia)', 'Eat more fruit, e.g. apples and pears.'],
  ['i.e.', 'тобто', 'es decir', 'that is (Latin: id est)', 'Come early, i.e. before nine.'],
  ['etc.', 'і так далі', 'etcétera', 'and so on (Latin: et cetera)', 'Bring paper, pens, etc.'],
  ['vs.', 'проти', 'contra', 'versus, against', 'Ukraine vs. Spain tonight.'],
  ['a.m.', 'до полудня', 'de la mañana', 'before noon (Latin: ante meridiem)', 'The shop opens at 9 a.m.'],
  ['p.m.', 'після полудня', 'de la tarde', 'after noon (Latin: post meridiem)', 'Call me at 6 p.m.'],
  ['DIY', 'зроби сам', 'hazlo tú mismo', 'do it yourself', 'He loves DIY projects at home.'],
  ['RSVP', 'просимо відповісти', 'se ruega contestación', 'please reply (French: répondez s’il vous plaît)', 'RSVP by Friday.'],
  ['ETA', 'очікуваний час прибуття', 'hora estimada de llegada', 'estimated time of arrival', "What's your ETA?"],
  ['TBA', 'буде оголошено', 'por anunciar', 'to be announced', 'The date is TBA.'],
  ['TBC', 'буде підтверджено', 'por confirmar', 'to be confirmed', 'Time: 7 pm, place TBC.'],
  ['N/A', 'не застосовується', 'no aplica', 'not applicable / not available', 'Middle name: N/A.'],
  ['FAQ', 'часті запитання', 'preguntas frecuentes', 'frequently asked questions', 'Read the FAQ before writing to us.'],
  ['DM', 'особисте повідомлення', 'mensaje directo', 'direct message', 'Send me a DM with your address.'],
  ['LOL', 'ржу не можу', 'me parto de risa', 'laughing out loud', 'That video was so funny, LOL.'],
  ['OMG', 'божечки', 'madre mía', 'oh my God', 'OMG, you won!'],
  ['IMO', 'на мою думку', 'en mi opinión', 'in my opinion', 'IMO, the first film was better.'],
  ['IDK', 'не знаю', 'no sé', "I don't know", 'IDK where he is.'],
  ['TBH', 'чесно кажучи', 'la verdad', 'to be honest', "TBH, I didn't like it."],
  ['BRB', 'зараз повернуся', 'ahora vuelvo', 'be right back', 'BRB, the doorbell is ringing.'],
  ['THX', 'дякую', 'gracias', 'thanks', 'THX for the help!'],
  ['PLS', 'будь ласка', 'por favor', 'please', 'Call me back pls.'],
  ['NP', 'нема за що', 'de nada', 'no problem', 'Thanks! – NP.'],
  ['AFAIK', 'наскільки я знаю', 'que yo sepa', 'as far as I know', 'AFAIK, the shop is closed on Sunday.'],
  ['ICYMI', 'якщо ти пропустив', 'por si te lo perdiste', 'in case you missed it', 'ICYMI, here’s the news from today.'],
  ['TL;DR', 'коротко', 'resumiendo', "too long; didn't read (a short summary)", 'TL;DR: the price goes up in May.'],
  ['FOMO', 'страх щось пропустити', 'miedo a perderse algo', 'fear of missing out', 'I went to the party because of FOMO.'],
  ['GOAT', 'найкращий усіх часів', 'el mejor de la historia', 'greatest of all time', 'Many call him the GOAT of football.'],
  ['AKA', 'також відомий як', 'alias', 'also known as', 'Peter Parker, AKA Spider-Man.'],
  ['CEO', 'генеральний директор', 'director ejecutivo', 'chief executive officer', 'She became the CEO last year.'],
  ['HR', 'відділ кадрів', 'recursos humanos', 'human resources', 'Send your CV to HR.'],
  ['CV', 'резюме', 'currículum', 'curriculum vitae, a list of your education and jobs', 'Update your CV before applying.'],
  ['PR', 'зв’язки з громадськістю', 'relaciones públicas', 'public relations', 'The company hired a PR agency.'],
  ['IT', 'інформаційні технології', 'informática', 'information technology', 'He works in IT.'],
  ['AI', 'штучний інтелект', 'inteligencia artificial', 'artificial intelligence', 'AI can translate texts.'],
  ['UFO', 'НЛО', 'ovni', 'unidentified flying object', 'They say they saw a UFO.'],
  ['VIP', 'особливо важлива персона', 'persona muy importante', 'very important person', 'We had VIP tickets.'],
  ['ID', 'посвідчення особи', 'documento de identidad', 'identification', 'Please show your ID.'],
  ['PIN', 'пін-код', 'PIN', 'personal identification number', "Don't tell anyone your PIN."],
  ['ATM', 'банкомат', 'cajero automático', 'automated teller machine', 'Is there an ATM near here?'],
  ['USB', 'USB', 'USB', 'universal serial bus (a connector for devices)', 'Plug the USB cable in.'],
  ['Wi-Fi', 'вайфай', 'wifi', 'wireless internet', "What's the Wi-Fi password?"],
  ['GPS', 'навігатор', 'GPS', 'global positioning system', 'Use the GPS to find the hotel.'],
  ['PDF', 'PDF-файл', 'PDF', 'portable document format', 'Send me the PDF.'],
  ['URL', 'адреса сайту', 'dirección web', 'uniform resource locator, a web address', 'Copy the URL into your browser.'],
  ['FAQ', 'часті запитання', 'preguntas frecuentes', 'frequently asked questions', 'See the FAQ on our site.'],
  ['P.S.', 'постскриптум', 'posdata', 'postscript, something added after a letter', 'P.S. I miss you.'],
  ['Mr', 'пан', 'señor', 'a title for a man', 'Mr Smith is our teacher.'],
  ['Mrs', 'пані (заміжня)', 'señora', 'a title for a married woman', 'Mrs Brown lives next door.'],
  ['Ms', 'пані', 'señora / señorita', 'a title for a woman (married or not)', 'Ms Lee will see you now.'],
  ['Dr', 'доктор', 'doctor', 'doctor', 'Dr Jones is a dentist.'],
  ['St', 'вулиця / святий', 'calle / san', 'street, or saint', 'He lives on Baker St.'],
  ['Ave', 'проспект', 'avenida', 'avenue', 'The café is on Fifth Ave.'],
  ['UK', 'Велика Британія', 'Reino Unido', 'the United Kingdom', 'She studied in the UK.'],
  ['USA', 'США', 'EE. UU.', 'the United States of America', 'He moved to the USA.'],
  ['EU', 'Європейський Союз', 'Unión Europea', 'the European Union', 'Ukraine wants to join the EU.'],
  ['UN', 'ООН', 'ONU', 'the United Nations', 'The UN met in New York.'],
  ['NATO', 'НАТО', 'OTAN', 'North Atlantic Treaty Organization', 'NATO countries met in Brussels.'],
  ['DOB', 'дата народження', 'fecha de nacimiento', 'date of birth', 'Write your DOB on the form.'],
  ['approx.', 'приблизно', 'aprox.', 'approximately', 'It takes approx. two hours.'],
  ['min.', 'хвилина / мінімум', 'min.', 'minute, or minimum', 'Wait 5 min., please.'],
  ['max.', 'максимум', 'máx.', 'maximum', 'Max. 20 people in the room.'],
  ['no.', 'номер', 'n.º', 'number', 'Room no. 12.'],
  ['dept.', 'відділ', 'depto.', 'department', 'The sales dept. is on floor 3.'],
  ['info', 'інформація', 'info', 'information', 'For more info, call us.'],
  ['ad', 'реклама', 'anuncio', 'advertisement', 'I saw an ad for this phone.'],
  ['app', 'застосунок', 'app', 'application (a program)', 'Download our app.'],
  ['lab', 'лабораторія', 'laboratorio', 'laboratory', 'The students are in the lab.'],
  ['gym', 'спортзал', 'gimnasio', 'gymnasium', 'I go to the gym after work.'],
  ['exam', 'іспит', 'examen', 'examination', 'The exam is on Monday.'],
  ['photo', 'фото', 'foto', 'photograph', 'Can I take a photo?'],
  ['fridge', 'холодильник', 'nevera', 'refrigerator', 'The milk is in the fridge.'],
  ['flu', 'грип', 'gripe', 'influenza', "He's in bed with the flu."],
  ['WYSIWYG', 'що бачиш, те й отримаєш', 'lo que ves es lo que obtienes', 'what you see is what you get', 'The editor is WYSIWYG.'],
  ['TGIF', 'нарешті п’ятниця', 'por fin es viernes', "thank God it's Friday", 'TGIF! Any plans for the weekend?'],
  ['OOO', 'немає в офісі', 'fuera de la oficina', 'out of office', "I'm OOO until Monday."],
  ['WFH', 'працюю з дому', 'teletrabajo', 'working from home', "I'm WFH today."],
  ['EOD', 'до кінця дня', 'al final del día', 'end of day', 'Send it by EOD.'],
  ['ROFL', 'качаюся від сміху', 'me revuelco de risa', 'rolling on the floor laughing', 'That joke! ROFL.'],
  ['JK', 'жартую', 'es broma', 'just kidding', "I'm leaving you all my money. JK!"],
  ['NVM', 'не зважай', 'olvídalo', 'never mind', 'NVM, I found it.'],
]

function toIdioms(rows: Row[], kind: IdiomKind): Idiom[] {
  const seen = new Set<string>()
  return rows.flatMap(([en, uk, es, meaning, example]) => {
    if (seen.has(en)) return []
    seen.add(en)
    return [{ kind, en, uk, es, meaning, example }]
  })
}

export const IDIOM_LIST: Idiom[] = toIdioms(IDIOMS, 'idiom')
export const ABBR_LIST: Idiom[] = toIdioms(ABBREVIATIONS, 'abbr')
export const ALL_IDIOMS: Idiom[] = [...IDIOM_LIST, ...ABBR_LIST]

/** The meaning shown to the reader: in their language, or plain English for English readers. */
export function meaningOf(item: Idiom, lang: string): string {
  if (lang.startsWith('uk')) return item.uk
  if (lang.startsWith('es')) return item.es
  return item.meaning
}

export type IdiomSet = 'idioms' | 'abbr' | 'mix'

/** The phrases for a round, shuffled. */
export function idiomsFor(set: IdiomSet, random: () => number = Math.random): Idiom[] {
  const list = set === 'idioms' ? IDIOM_LIST : set === 'abbr' ? ABBR_LIST : ALL_IDIOMS
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

/** A statement to judge: the phrase with its own meaning (half the time) or another one's. */
export function statementOf(item: Idiom, pool: readonly Idiom[], lang: string, random: () => number = Math.random): { shown: string; right: boolean } {
  if (random() < 0.5) return { shown: meaningOf(item, lang), right: true }
  const others = pool.filter((o) => o.kind === item.kind && meaningOf(o, lang) !== meaningOf(item, lang))
  const other = others[Math.floor(random() * others.length)] ?? item
  return { shown: meaningOf(other, lang), right: other === item }
}

/** Four meanings to pick from, the right one among them. */
export function choicesOf(item: Idiom, pool: readonly Idiom[], lang: string, random: () => number = Math.random): string[] {
  const right = meaningOf(item, lang)
  const wrong = [...new Set(pool.filter((o) => o.kind === item.kind).map((o) => meaningOf(o, lang)).filter((m) => m !== right))]
  for (let i = wrong.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[wrong[i], wrong[j]] = [wrong[j]!, wrong[i]!]
  }
  const options = [right, ...wrong.slice(0, 3)]
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[options[i], options[j]] = [options[j]!, options[i]!]
  }
  return options
}

/** Marks the words of a duel room as idioms (see idiomsForRoom / idiomsFromRoom). */
const ROOM_MARK = 'idiom-duel'

/**
 * The phrases of a duel with friends, as room words: everyone plays the same phrases in the same
 * order. A room holds 80 words at most, so it takes 60.
 */
export function idiomsForRoom(set: IdiomSet, random: () => number): Array<{ id: string; word: string; translation: string; pronunciation: string; examples: string; explanation: string; category: string }> {
  return idiomsFor(set, random)
    .slice(0, 60)
    .map((item) => ({ id: item.en, word: item.en, translation: item.meaning, pronunciation: '', examples: '', explanation: '', category: ROOM_MARK }))
}

/** The phrases of a duel room, in its order; null when the words aren't a duel's idioms. */
export function idiomsFromRoom(words: ReadonlyArray<{ word: string; category?: string }> | undefined): Idiom[] | null {
  if (!words?.length || words.some((w) => w.category !== ROOM_MARK)) return null
  const byEn = new Map(ALL_IDIOMS.map((item) => [item.en, item]))
  const list = words.map((w) => byEn.get(w.word)).filter((item): item is Idiom => Boolean(item))
  return list.length ? list : null
}

/** A repeatable "random" from a number, so everyone in a duel sees the same thing at each step. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let x = Math.imul(a ^ (a >>> 15), 1 | a)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}
