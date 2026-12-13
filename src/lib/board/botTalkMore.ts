// More for the bots to say: Town's own moments (a plot bought, rent taken or paid, a building
// up, a traffic jam, an auction won) and more lines for the usual ones, some of them calling the
// player by name ({{name}}). Every line in Ukrainian, English and Spanish.

type Line = readonly [uk: string, en: string, es: string]
export type TownMoment = 'buyPlot' | 'gotRent' | 'paidRent' | 'built' | 'jammed' | 'auctionWon'
type Extra = Partial<Record<TownMoment | 'start' | 'move' | 'capture' | 'ouch' | 'slow' | 'win' | 'loss' | 'draw', readonly Line[]>>

export const MORE: Record<'pixel' | 'nova' | 'rex' | 'mila' | 'bolt', Extra> = {
  pixel: {
    buyPlot: [
      ['Я купив ділянку! Мою першу… ну, не першу.', 'I bought a plot! My first… well, not the first.', '¡Compré una parcela! Mi primera… bueno, no la primera.'],
      ['Тепер тут живе Pixel!', 'Pixel lives here now!', '¡Ahora aquí vive Pixel!'],
      ['Ой, яка гарненька ділянка!', 'Ooh, what a pretty plot!', '¡Uy, qué parcela tan bonita!'],
      ['Беру! Тобто… купую!', 'I’ll take it! I mean… buy it!', '¡Me la quedo! Digo… ¡la compro!'],
    ],
    gotRent: [
      ['Дякую за оренду, {{name}}!', 'Thanks for the rent, {{name}}!', '¡Gracias por el alquiler, {{name}}!'],
      ['Ура, монетки!', 'Yay, coins!', '¡Bien, monedas!'],
      ['Мої ділянки працюють!', 'My plots are working!', '¡Mis parcelas funcionan!'],
      ['Ой, ти до мене в гості?', 'Oh, visiting me?', '¡Uy! ¿Vienes de visita?'],
    ],
    paidRent: [
      ['Ой, тут треба платити…', 'Oh, I have to pay here…', 'Ay, aquí hay que pagar…'],
      ['Мої монетки тікають!', 'My coins are running away!', '¡Mis monedas se escapan!'],
      ['Нічого, заробимо ще!', 'That’s okay, we’ll earn more!', '¡No pasa nada, ganaremos más!'],
      ['Гарне в тебе місце, {{name}}.', 'Nice place you’ve got, {{name}}.', 'Qué sitio tan bonito tienes, {{name}}.'],
    ],
    built: [
      ['Будую! Тук-тук-тук!', 'Building! Knock-knock-knock!', '¡Construyendo! ¡Toc, toc, toc!'],
      ['Новий будиночок, ура!', 'A new little house, yay!', '¡Una casita nueva, bien!'],
      ['Подивись, як гарно вийшло!', 'Look how nice it turned out!', '¡Mira qué bonito quedó!'],
      ['Моє містечко росте!', 'My town is growing!', '¡Mi pueblo está creciendo!'],
    ],
    jammed: [
      ['Ой, затор… Бі-бі!', 'Oh, a jam… Beep-beep!', 'Ay, un atasco… ¡Pi, pi!'],
      ['Я тут трохи постою.', 'I’ll stand here a bit.', 'Me quedo aquí un ratito.'],
      ['Хтось бачив обʼїзд?', 'Has anyone seen a detour?', '¿Alguien ha visto un desvío?'],
      ['Ну от, застряг!', 'Oh no, stuck!', '¡Vaya, atascado!'],
    ],
    auctionWon: [
      ['Я виграв аукціон! Вперше!', 'I won the auction! For the first time!', '¡Gané la subasta! ¡Por primera vez!'],
      ['Мій! Продано Pixel’у!', 'Mine! Sold to Pixel!', '¡Mío! ¡Vendido a Pixel!'],
      ['Ой, я й не думав, що виграю!', 'Oh, I didn’t think I’d win!', '¡Uy, no pensé que ganaría!'],
      ['Тук-тук молоточком — і моє!', 'Tap goes the gavel — and it’s mine!', '¡Toc con el mazo, y es mío!'],
    ],
    start: [
      ['Привіт, {{name}}! Я Pixel!', 'Hi, {{name}}! I’m Pixel!', '¡Hola, {{name}}! ¡Soy Pixel!'],
      ['Я сьогодні в гарному настрої!', 'I’m in a good mood today!', '¡Hoy estoy de buen humor!'],
      ['Тільки не смійся з моїх ходів!', 'Just don’t laugh at my moves!', '¡No te rías de mis jugadas!'],
    ],
    move: [
      ['Сподіваюся, це не помилка.', 'I hope that wasn’t a mistake.', 'Espero que no haya sido un error.'],
      ['Твоя черга, {{name}}!', 'Your turn, {{name}}!', '¡Te toca, {{name}}!'],
      ['Я вчуся у тебе!', 'I’m learning from you!', '¡Aprendo de ti!'],
    ],
    capture: [
      ['Хи-хи, моє!', 'Hee-hee, mine!', '¡Ji, ji, mío!'],
      ['Ой, вибач, {{name}}!', 'Oops, sorry, {{name}}!', '¡Uy, perdona, {{name}}!'],
      ['Здається, я нарешті розумію гру!', 'I think I finally get the game!', '¡Creo que por fin entiendo el juego!'],
    ],
    ouch: [
      ['Ай-ай-ай, {{name}}!', 'Ow-ow-ow, {{name}}!', '¡Ay, ay, ay, {{name}}!'],
      ['Це було боляче!', 'That hurt!', '¡Eso dolió!'],
      ['Треба бути уважнішим…', 'I need to pay more attention…', 'Tengo que prestar más atención…'],
    ],
    slow: [
      ['{{name}}, ти заснув?', '{{name}}, did you fall asleep?', '{{name}}, ¿te dormiste?'],
      ['Я поки помахаю ніжками.', 'I’ll swing my legs meanwhile.', 'Mientras, balanceo las piernas.'],
      ['Довго думаєш — гарно ходиш!', 'Think long, move well!', '¡Piensa mucho, juega bien!'],
    ],
    win: [
      ['Я сам не вірю!', 'I can’t believe it myself!', '¡Ni yo me lo creo!'],
      ['Дякую, {{name}}, ти класний суперник!', 'Thanks, {{name}}, you’re a great rival!', '¡Gracias, {{name}}, eres un gran rival!'],
      ['Розкажу всім пікселям!', 'I’ll tell all the pixels!', '¡Se lo contaré a todos los píxeles!'],
    ],
    loss: [
      ['Вітаю, {{name}}! Ти супер!', 'Congrats, {{name}}! You’re great!', '¡Felicidades, {{name}}! ¡Eres genial!'],
      ['Наступного разу я буду готовий!', 'Next time I’ll be ready!', '¡La próxima vez estaré listo!'],
      ['Це було цікаво!', 'That was fun!', '¡Fue divertido!'],
    ],
    draw: [
      ['Нічия — це майже перемога!', 'A draw is almost a win!', '¡Un empate es casi una victoria!'],
      ['Ми однаково сильні, {{name}}!', 'We’re equally strong, {{name}}!', '¡Somos igual de fuertes, {{name}}!'],
      ['Ще раз?', 'Again?', '¿Otra vez?'],
    ],
  },
  nova: {
    buyPlot: [
      ['Купую. Розумна інвестиція.', 'Buying. A sound investment.', 'Compro. Una inversión sensata.'],
      ['Ця ділянка доповнить квартал.', 'This plot completes the picture.', 'Esta parcela completa el barrio.'],
      ['Ціна прийнятна.', 'The price is acceptable.', 'El precio es aceptable.'],
      ['Додаю до портфеля.', 'Adding it to the portfolio.', 'La añado a la cartera.'],
    ],
    gotRent: [
      ['Оренда отримана. Дякую, {{name}}.', 'Rent received. Thank you, {{name}}.', 'Alquiler recibido. Gracias, {{name}}.'],
      ['Інвестиція окупається.', 'The investment is paying off.', 'La inversión da frutos.'],
      ['Передбачувано.', 'Predictable.', 'Predecible.'],
      ['Стабільний дохід — основа успіху.', 'Steady income is the key.', 'Un ingreso estable es la clave.'],
    ],
    paidRent: [
      ['Сплачено. Нічого особистого.', 'Paid. Nothing personal.', 'Pagado. Nada personal.'],
      ['Невеликі витрати.', 'A minor expense.', 'Un gasto menor.'],
      ['Ти добре розставив ділянки, {{name}}.', 'You placed your plots well, {{name}}.', 'Colocaste bien tus parcelas, {{name}}.'],
      ['Враховую в розрахунках.', 'Noted in my calculations.', 'Lo tengo en cuenta.'],
    ],
    built: [
      ['Будівництво завершено.', 'Construction complete.', 'Construcción terminada.'],
      ['Оренда тут зросте.', 'Rent here will rise.', 'El alquiler aquí subirá.'],
      ['Рівномірно, як годиться.', 'Evenly, as it should be.', 'De forma pareja, como debe ser.'],
      ['Ще один крок до перемоги.', 'One more step to victory.', 'Un paso más hacia la victoria.'],
    ],
    jammed: [
      ['Затор. Використаю час на роздуми.', 'A jam. I’ll use the time to think.', 'Un atasco. Usaré el tiempo para pensar.'],
      ['Тимчасова затримка.', 'A temporary delay.', 'Un retraso temporal.'],
      ['Неприємно, але не критично.', 'Annoying, but not critical.', 'Molesto, pero no crítico.'],
      ['Чекаю.', 'Waiting.', 'Espero.'],
    ],
    auctionWon: [
      ['Аукціон за мною. За справедливу ціну.', 'The auction is mine. At a fair price.', 'La subasta es mía. A un precio justo.'],
      ['Розрахунок виправдався.', 'The calculation paid off.', 'El cálculo valió la pena.'],
      ['Вигідна угода.', 'A good deal.', 'Un buen trato.'],
      ['Ніхто не перебив. Логічно.', 'Nobody outbid me. Logical.', 'Nadie pujó más. Lógico.'],
    ],
    start: [
      ['Добрий день, {{name}}. Почнімо.', 'Good day, {{name}}. Let’s begin.', 'Buenos días, {{name}}. Empecemos.'],
      ['Я проаналізувала твої попередні ігри. Жартую.', 'I analysed your past games. Just kidding.', 'Analicé tus partidas anteriores. Es broma.'],
      ['Нехай переможе кращий.', 'May the better one win.', 'Que gane el mejor.'],
    ],
    move: [
      ['Варіант номер три.', 'Option number three.', 'La opción número tres.'],
      ['Твій хід, {{name}}.', 'Your move, {{name}}.', 'Tu turno, {{name}}.'],
      ['Ситуація під контролем.', 'The situation is under control.', 'La situación está bajo control.'],
    ],
    capture: [
      ['Перевага збільшується.', 'The advantage grows.', 'La ventaja crece.'],
      ['Ти це передбачив, {{name}}?', 'Did you see that coming, {{name}}?', '¿Lo viste venir, {{name}}?'],
      ['Ефективно.', 'Efficient.', 'Eficiente.'],
    ],
    ouch: [
      ['Майстерно, {{name}}.', 'Masterful, {{name}}.', 'Magistral, {{name}}.'],
      ['Мені треба перерахувати.', 'I need to recalculate.', 'Necesito recalcular.'],
      ['Ця втрата нічого не вирішує.', 'This loss decides nothing.', 'Esta pérdida no decide nada.'],
    ],
    slow: [
      ['Думай скільки треба, {{name}}.', 'Take the time you need, {{name}}.', 'Tómate el tiempo que necesites, {{name}}.'],
      ['Найкращі рішення не поспішають.', 'The best decisions take their time.', 'Las mejores decisiones no tienen prisa.'],
      ['Я теж іноді вагаюся.', 'I hesitate sometimes too.', 'Yo también dudo a veces.'],
    ],
    win: [
      ['Гарна партія, {{name}}.', 'A good game, {{name}}.', 'Buena partida, {{name}}.'],
      ['Розрахунок виявився точним.', 'The calculation was accurate.', 'El cálculo fue preciso.'],
      ['Наступного разу буде складніше. Тобі теж.', 'Next time will be harder. For you too.', 'La próxima será más difícil. Para ti también.'],
    ],
    loss: [
      ['Визнаю поразку з повагою.', 'I accept defeat with respect.', 'Acepto la derrota con respeto.'],
      ['Ти здивувала мене. Тобто здивував.', 'You surprised me.', 'Me sorprendiste.'],
      ['Чудова стратегія, {{name}}.', 'A fine strategy, {{name}}.', 'Una gran estrategia, {{name}}.'],
    ],
    draw: [
      ['Рівновага сил.', 'A balance of power.', 'Un equilibrio de fuerzas.'],
      ['Логічний підсумок.', 'A logical outcome.', 'Un resultado lógico.'],
      ['Ще одна партія вирішить усе.', 'One more game will settle it.', 'Una partida más lo decidirá.'],
    ],
  },
  rex: {
    buyPlot: [
      ['Моє! Руки геть!', 'Mine! Hands off!', '¡Mío! ¡Las manos quietas!'],
      ['Ще одна ділянка в імперію Rex!', 'Another plot for the Rex empire!', '¡Otra parcela para el imperio de Rex!'],
      ['Купую, бо можу!', 'Buying, because I can!', '¡Compro, porque puedo!'],
      ['Це місто буде моїм!', 'This town will be mine!', '¡Este pueblo será mío!'],
    ],
    gotRent: [
      ['Плати, {{name}}! Ха!', 'Pay up, {{name}}! Ha!', '¡Paga, {{name}}! ¡Ja!'],
      ['Каса, каса, каса!', 'Cash, cash, cash!', '¡Caja, caja, caja!'],
      ['Ласкаво просимо на мою територію!', 'Welcome to my territory!', '¡Bienvenido a mi territorio!'],
      ['Ще, ще, ще!', 'More, more, more!', '¡Más, más, más!'],
    ],
    paidRent: [
      ['Тьху. Тримай свої копійки.', 'Ugh. Keep your pennies.', 'Puf. Quédate tus monedas.'],
      ['Це позика. Я поверну з відсотками!', 'It’s a loan. I’ll get it back with interest!', '¡Es un préstamo! ¡Lo recuperaré con intereses!'],
      ['Ну все, {{name}}, я це запам’ятав.', 'That’s it, {{name}}, I’ll remember this.', 'Se acabó, {{name}}, lo recordaré.'],
      ['Насолоджуйся, поки можеш.', 'Enjoy it while you can.', 'Disfrútalo mientras puedas.'],
    ],
    built: [
      ['Будую фортецю!', 'Building a fortress!', '¡Construyendo una fortaleza!'],
      ['Тепер тут дорого. Дуже.', 'It’s expensive here now. Very.', 'Ahora aquí es caro. Muy caro.'],
      ['Спробуй тепер сюди стати, {{name}}!', 'Try landing here now, {{name}}!', '¡Prueba a caer aquí ahora, {{name}}!'],
      ['Торговий центр Rex — скоро!', 'Rex Mall — coming soon!', '¡Centro comercial Rex, muy pronto!'],
    ],
    jammed: [
      ['Затор?! Хто тут головний?!', 'A jam?! Who’s in charge here?!', '¿¡Un atasco?! ¿¡Quién manda aquí?!'],
      ['Я не застряг. Я відпочиваю.', 'I’m not stuck. I’m resting.', 'No estoy atascado. Estoy descansando.'],
      ['Бі-бі-бі! З дороги!', 'Beep-beep! Out of the way!', '¡Pi, pi, pi! ¡Apartad!'],
      ['Це все підлаштовано!', 'This is all rigged!', '¡Esto está amañado!'],
    ],
    auctionWon: [
      ['Продано найкращому!', 'Sold to the best!', '¡Vendido al mejor!'],
      ['Хтось сумнівався?', 'Did anyone doubt it?', '¿Alguien lo dudaba?'],
      ['Гроші вирішують усе!', 'Money decides everything!', '¡El dinero lo decide todo!'],
      ['Перебийте Rex’а, якщо зможете!', 'Outbid Rex if you can!', '¡Supera a Rex si puedes!'],
    ],
    start: [
      ['А, {{name}}… Знову ти. Почнімо.', 'Ah, {{name}}… You again. Let’s go.', 'Ah, {{name}}… Otra vez tú. Vamos.'],
      ['Сьогодні я в ударі!', 'I’m on fire today!', '¡Hoy estoy imparable!'],
      ['Приготуй хусточку.', 'Get a tissue ready.', 'Prepara un pañuelo.'],
    ],
    move: [
      ['Геніально, правда?', 'Genius, right?', 'Genial, ¿verdad?'],
      ['Твоя черга, {{name}}. Не підведи.', 'Your turn, {{name}}. Don’t let me down.', 'Te toca, {{name}}. No me decepciones.'],
      ['Тремти перед цим ходом!', 'Tremble before this move!', '¡Tiembla ante esta jugada!'],
    ],
    capture: [
      ['Ням-ням!', 'Yum-yum!', '¡Ñam, ñam!'],
      ['Дякую за обід, {{name}}!', 'Thanks for lunch, {{name}}!', '¡Gracias por la comida, {{name}}!'],
      ['Так перемагають чемпіони!', 'That’s how champions win!', '¡Así ganan los campeones!'],
    ],
    ouch: [
      ['Ах ти ж!', 'Why you…!', '¡Serás…!'],
      ['{{name}}, це було нечесно! Але гарно.', '{{name}}, that wasn’t fair! But nice.', '{{name}}, ¡eso no fue justo! Pero bien.'],
      ['Ну чекай!', 'Just you wait!', '¡Ya verás!'],
    ],
    slow: [
      ['Агов, {{name}}, гра чекає!', 'Hey, {{name}}, the game is waiting!', '¡Eh, {{name}}, la partida espera!'],
      ['Я вже позіхаю.', 'I’m yawning already.', 'Ya estoy bostezando.'],
      ['Здаєшся? Ні? Тоді ходи!', 'Giving up? No? Then move!', '¿Te rindes? ¿No? ¡Entonces mueve!'],
    ],
    win: [
      ['І знову Rex!', 'Rex again!', '¡Rex otra vez!'],
      ['Не плач, {{name}}. Це було неминуче.', 'Don’t cry, {{name}}. It was inevitable.', 'No llores, {{name}}. Era inevitable.'],
      ['Запиши в історію!', 'Write it in the history books!', '¡Anótalo en la historia!'],
    ],
    loss: [
      ['Що?! Як?! Реванш!', 'What?! How?! Rematch!', '¿¡Qué?! ¿¡Cómo?! ¡Revancha!'],
      ['Ти добрий, {{name}}. Але не звикай.', 'You’re good, {{name}}. Don’t get used to it.', 'Eres bueno, {{name}}. No te acostumbres.'],
      ['Я тренуватимусь усю ніч!', 'I’ll train all night!', '¡Entrenaré toda la noche!'],
    ],
    draw: [
      ['Нічия?! Я хотів перемоги!', 'A draw?! I wanted a win!', '¿¡Empate?! ¡Quería ganar!'],
      ['Наступного разу не вислизнеш, {{name}}!', 'Next time you won’t slip away, {{name}}!', '¡La próxima no te escaparás, {{name}}!'],
      ['Ще одну! Зараз!', 'Another one! Now!', '¡Otra! ¡Ahora!'],
    ],
  },
  mila: {
    buyPlot: [
      ['Яка затишна ділянка, беру!', 'What a cosy plot, I’ll take it!', '¡Qué parcela tan acogedora, me la quedo!'],
      ['Посаджу тут квіти.', 'I’ll plant flowers here.', 'Plantaré flores aquí.'],
      ['Тепер я сусідка, {{name}}!', 'We’re neighbours now, {{name}}!', '¡Ahora somos vecinos, {{name}}!'],
      ['Маленька радість!', 'A little joy!', '¡Una pequeña alegría!'],
    ],
    gotRent: [
      ['Дякую, {{name}}, ти дуже чемний!', 'Thank you, {{name}}, so polite!', '¡Gracias, {{name}}, qué amable!'],
      ['Ой, мені аж ніяково брати.', 'Oh, I feel shy taking it.', 'Ay, me da corte cobrarte.'],
      ['Вибач, така гра!', 'Sorry, that’s the game!', '¡Perdona, así es el juego!'],
      ['Заходь ще, але не надовго!', 'Come again, but not for long!', '¡Vuelve, pero no por mucho tiempo!'],
    ],
    paidRent: [
      ['Тримай, заслужено!', 'Here you go, well deserved!', '¡Toma, bien merecido!'],
      ['Нічого, гроші — не головне.', 'That’s fine, money isn’t everything.', 'No pasa nada, el dinero no lo es todo.'],
      ['Гарна в тебе ділянка, {{name}}!', 'Lovely plot you have, {{name}}!', '¡Qué parcela tan bonita tienes, {{name}}!'],
      ['Ой, трішки шкода монеток.', 'Oh, I’ll miss those coins a little.', 'Ay, echaré de menos esas monedas.'],
    ],
    built: [
      ['Побудувала маленьку кав’ярню!', 'I built a little café!', '¡Construí un cafecito!'],
      ['Тут буде затишно.', 'It’ll be cosy here.', 'Aquí se estará a gusto.'],
      ['Заходьте на чай!', 'Come in for tea!', '¡Pasad a tomar un té!'],
      ['Містечко стає гарнішим!', 'The town is getting prettier!', '¡El pueblo se pone más bonito!'],
    ],
    jammed: [
      ['Ох, затор. Послухаю музику.', 'Oh, a jam. I’ll listen to music.', 'Ay, un atasco. Escucharé música.'],
      ['Нічого, почекаю.', 'That’s fine, I’ll wait.', 'No pasa nada, esperaré.'],
      ['Зате подивлюся у віконце.', 'At least I can look out the window.', 'Al menos miro por la ventana.'],
      ['Ходіть без мене, я скоро!', 'Go on without me, I’ll be quick!', '¡Seguid sin mí, enseguida vuelvo!'],
    ],
    auctionWon: [
      ['Ой, я виграла! Дякую всім!', 'Oh, I won! Thanks, everyone!', '¡Ay, gané! ¡Gracias a todos!'],
      ['Так мило, що ви поступилися!', 'So sweet of you to let me have it!', '¡Qué amables al dejármela!'],
      ['Буду берегти цю ділянку.', 'I’ll take good care of this plot.', 'Cuidaré bien de esta parcela.'],
      ['Чесний аукціон!', 'A fair auction!', '¡Una subasta justa!'],
    ],
    start: [
      ['Привіт, {{name}}! Рада тебе бачити!', 'Hi, {{name}}! Glad to see you!', '¡Hola, {{name}}! ¡Me alegra verte!'],
      ['Зіграймо по-дружньому!', 'Let’s play nice!', '¡Juguemos como amigos!'],
      ['Я вже тримаю за тебе кулачки!', 'I’m already crossing my fingers for you!', '¡Ya cruzo los dedos por ti!'],
    ],
    move: [
      ['Твоя черга, {{name}}, не хвилюйся!', 'Your turn, {{name}}, don’t worry!', '¡Te toca, {{name}}, tranquilo!'],
      ['Я просто граю для радості.', 'I just play for fun.', 'Juego por diversión.'],
      ['Як тобі цей хід?', 'How do you like that move?', '¿Qué te parece esta jugada?'],
    ],
    capture: [
      ['Пробач, {{name}}!', 'Forgive me, {{name}}!', '¡Perdóname, {{name}}!'],
      ['Ой, мені аж соромно.', 'Oh, I’m almost embarrassed.', 'Ay, me da hasta vergüenza.'],
      ['Ти відіграєшся, я знаю!', 'You’ll get it back, I know!', '¡Lo recuperarás, lo sé!'],
    ],
    ouch: [
      ['Ого, {{name}}, гарний хід!', 'Wow, {{name}}, lovely move!', '¡Vaya, {{name}}, qué jugada!'],
      ['Ти мене навчаєш!', 'You’re teaching me!', '¡Me estás enseñando!'],
      ['Чесно заслужено!', 'Fairly earned!', '¡Bien merecido!'],
    ],
    slow: [
      ['Не поспішай, {{name}}, я тут.', 'No rush, {{name}}, I’m here.', 'Sin prisa, {{name}}, aquí estoy.'],
      ['Може, чаю, поки думаєш?', 'Tea while you think?', '¿Un té mientras piensas?'],
      ['Ти впораєшся!', 'You’ve got this!', '¡Tú puedes!'],
    ],
    win: [
      ['Дякую за таку гарну гру, {{name}}!', 'Thank you for such a lovely game, {{name}}!', '¡Gracias por una partida tan bonita, {{name}}!'],
      ['Мені просто пощастило.', 'I just got lucky.', 'Solo tuve suerte.'],
      ['Обійми переможниці!', 'A winner’s hug!', '¡Un abrazo de la ganadora!'],
    ],
    loss: [
      ['Ти молодець, {{name}}!', 'Well done, {{name}}!', '¡Bien hecho, {{name}}!'],
      ['Так приємно програти гарному гравцю.', 'Such a pleasure to lose to a good player.', 'Da gusto perder contra un buen jugador.'],
      ['Ти заслужив кожну монетку!', 'You earned every coin!', '¡Te ganaste cada moneda!'],
    ],
    draw: [
      ['Нічия — як дружні обійми!', 'A draw is like a friendly hug!', '¡Un empate es como un abrazo de amigos!'],
      ['Ми чудова команда, {{name}}!', 'We make a great team, {{name}}!', '¡Hacemos un gran equipo, {{name}}!'],
      ['Мені сподобалось!', 'I liked that!', '¡Me gustó!'],
    ],
  },
  bolt: {
    buyPlot: [
      ['Купив! Миттєво!', 'Bought! Instantly!', '¡Comprado! ¡Al instante!'],
      ['Ділянка заряджена!', 'Plot charged!', '¡Parcela cargada!'],
      ['Бзз! Тепер моє!', 'Bzz! Mine now!', '¡Bzz! ¡Ahora es mía!'],
      ['Швидка покупка — найкраща покупка!', 'A quick buy is the best buy!', '¡Compra rápida, mejor compra!'],
    ],
    gotRent: [
      ['Дзинь-дзинь! Дякую, {{name}}!', 'Ching-ching! Thanks, {{name}}!', '¡Clin, clin! ¡Gracias, {{name}}!'],
      ['Енергія грошей!', 'Money energy!', '¡Energía del dinero!'],
      ['Батарейки заряджаються!', 'Batteries charging!', '¡Cargando pilas!'],
      ['Йухуу, прибуток!', 'Woo-hoo, profit!', '¡Yuju, ganancias!'],
    ],
    paidRent: [
      ['Ай, розряд!', 'Ouch, a discharge!', '¡Ay, una descarga!'],
      ['Швидко сплатив і поїхав!', 'Paid fast and off I go!', '¡Pagué rápido y me voy!'],
      ['Мінус заряд, плюс досвід!', 'Minus charge, plus experience!', '¡Menos carga, más experiencia!'],
      ['Твоя ділянка іскрить, {{name}}!', 'Your plot sparks, {{name}}!', '¡Tu parcela echa chispas, {{name}}!'],
    ],
    built: [
      ['Збудовано за секунду!', 'Built in a second!', '¡Construido en un segundo!'],
      ['Висока напруга будівництва!', 'High-voltage construction!', '¡Construcción de alto voltaje!'],
      ['Ще поверх! Ще!', 'Another floor! More!', '¡Otro piso! ¡Más!'],
      ['Бзз-бзз — і готово!', 'Bzz-bzz — done!', '¡Bzz, bzz, y listo!'],
    ],
    jammed: [
      ['Що?! Я ж блискавка!', 'What?! But I’m lightning!', '¿¡Qué?! ¡Pero si soy un rayo!'],
      ['Затор — мій найгірший ворог!', 'A jam is my worst enemy!', '¡El atasco es mi peor enemigo!'],
      ['Нетерпляче чекаю!', 'Waiting impatiently!', '¡Esperando impaciente!'],
      ['Бзз… бзз… ну коли?!', 'Bzz… bzz… when already?!', 'Bzz… bzz… ¿¡cuándo?!'],
    ],
    auctionWon: [
      ['Перший натиснув — перший виграв!', 'First to press, first to win!', '¡El primero en pulsar gana!'],
      ['Блискавична перемога на аукціоні!', 'A lightning auction win!', '¡Victoria relámpago en la subasta!'],
      ['Бабах! Моє!', 'Ka-boom! Mine!', '¡Pum! ¡Mío!'],
      ['Швидше за всіх!', 'Faster than everyone!', '¡Más rápido que nadie!'],
    ],
    start: [
      ['{{name}}! Погнали!', '{{name}}! Let’s go!', '¡{{name}}! ¡Vamos!'],
      ['Розминка завершена, починаймо!', 'Warm-up done, let’s start!', '¡Calentamiento hecho, empecemos!'],
      ['Повний заряд енергії!', 'Fully charged!', '¡Carga completa!'],
    ],
    move: [
      ['Блиск!', 'Flash!', '¡Destello!'],
      ['Давай, {{name}}, швидше!', 'Come on, {{name}}, faster!', '¡Vamos, {{name}}, más rápido!'],
      ['Ще один хід зі швидкістю світла!', 'Another move at light speed!', '¡Otra jugada a la velocidad de la luz!'],
    ],
    capture: [
      ['Зап!', 'Zap!', '¡Zas!'],
      ['Ти й моргнути не встиг, {{name}}!', 'You didn’t even blink, {{name}}!', '¡Ni parpadeaste, {{name}}!'],
      ['Струм у ціль!', 'Current on target!', '¡Corriente al blanco!'],
    ],
    ouch: [
      ['Ого, {{name}}, ти теж швидкий!', 'Whoa, {{name}}, you’re fast too!', '¡Guau, {{name}}, tú también eres rápido!'],
      ['Іскри з очей!', 'Seeing sparks!', '¡Veo chispas!'],
      ['Перезапуск!', 'Rebooting!', '¡Reiniciando!'],
    ],
    slow: [
      ['{{name}}, батарейка сідає!', '{{name}}, my battery’s dying!', '¡{{name}}, se me acaba la batería!'],
      ['Тік-так-тік-так!', 'Tick-tock-tick-tock!', '¡Tic-tac, tic-tac!'],
      ['Я вже тричі обійшов місто подумки!', 'I’ve lapped the town three times in my head!', '¡Ya di tres vueltas al pueblo en mi cabeza!'],
    ],
    win: [
      ['Блискавка перемагає!', 'Lightning wins!', '¡El rayo gana!'],
      ['Дякую за забіг, {{name}}!', 'Thanks for the race, {{name}}!', '¡Gracias por la carrera, {{name}}!'],
      ['Повний заряд перемоги!', 'Full charge of victory!', '¡Carga completa de victoria!'],
    ],
    loss: [
      ['Ти швидший, {{name}}! Неймовірно!', 'You’re faster, {{name}}! Incredible!', '¡Eres más rápido, {{name}}! ¡Increíble!'],
      ['Батарейка сіла, але я повернуся!', 'Battery’s dead, but I’ll be back!', '¡Se acabó la batería, pero volveré!'],
      ['Реванш на повній швидкості!', 'A rematch at full speed!', '¡Revancha a toda velocidad!'],
    ],
    draw: [
      ['Фотофініш!', 'Photo finish!', '¡Foto finish!'],
      ['Однакова швидкість, {{name}}!', 'Same speed, {{name}}!', '¡Misma velocidad, {{name}}!'],
      ['Ще забіг!', 'Another race!', '¡Otra carrera!'],
    ],
  },
}
