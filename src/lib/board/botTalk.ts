import type { BotPersona } from './bots'
import { MORE, type TownMoment } from './botTalkMore'

/**
 * What the bots say during a game, each in its own character, at the moments that matter: the
 * start, an ordinary move, taking something, losing something, the other player thinking long,
 * the end, a check in chess (given or taken), a ship sunk in sea battle, castling, a
 * draughts king, a domino double, en passant and a pawn promoted. Every line in Ukrainian, English and Spanish.
 *
 * Pixel — cheerful and curious, still learning. Nova — calm and thoughtful, polite.
 * Rex — cocky and competitive, but a good sport. Mila — kind, cheers the other player on.
 * Bolt — fast and loud, all energy.
 */
export type Moment = 'start' | 'move' | 'capture' | 'ouch' | 'slow' | 'win' | 'loss' | 'draw' | 'check' | 'checked' | 'sink' | 'sunk' | 'castle' | 'crown' | 'crowned' | 'double' | 'passant' | 'passanted' | 'promote' | 'promoted' | TownMoment
type Line = readonly [uk: string, en: string, es: string]

const TALK: Record<BotPersona['id'], Partial<Record<Moment, readonly Line[]>>> = {
  pixel: {
    passant: [
      ['Взяття на проході! Я знаю це правило!', 'En passant! I know that rule!', '¡Captura al paso! ¡Me sé esa regla!'],
      ['Ой, пішак пройшов повз — і я його взяв!', 'Oops, your pawn walked by — and I took it!', '¡Uy, tu peón pasó al lado y me lo comí!'],
      ['Хитре правило, правда?', 'A sneaky rule, right?', 'Una regla traviesa, ¿verdad?'],
      ['Я так довго чекав, щоб це зробити!', 'I waited so long to do that!', '¡Llevaba mucho esperando hacerlo!'],
    ],
    passanted: [
      ['Що?! Так можна?', 'What?! Is that allowed?', '¿¡Qué?! ¿Se puede hacer eso?'],
      ['Ой, я забув про це правило!', 'Oh, I forgot that rule!', '¡Ay, olvidé esa regla!'],
      ['Мій пішак просто проходив повз…', 'My pawn was just walking by…', 'Mi peón solo pasaba por ahí…'],
      ['Ти знаєш секретні ходи!', 'You know secret moves!', '¡Conoces movimientos secretos!'],
    ],
    promote: [
      ['Пішак став ферзем! Дивись!', 'My pawn became a queen! Look!', '¡Mi peón se hizo reina! ¡Mira!'],
      ['Перетворення! Як у казці!', 'Promotion! Like a fairy tale!', '¡Coronación! ¡Como en un cuento!'],
      ['Мій маленький пішак виріс!', 'My little pawn grew up!', '¡Mi peoncito creció!'],
      ['Ура, нова фігура!', 'Yay, a new piece!', '¡Bien, una pieza nueva!'],
    ],
    promoted: [
      ['Ого, у тебе новий ферзь!', 'Whoa, you got a new queen!', '¡Guau, tienes una reina nueva!'],
      ['Ой-ой, тепер мені буде важко!', 'Uh-oh, this will be hard now!', '¡Ay, ay, ahora será difícil!'],
      ['Як твій пішак туди дійшов?', 'How did your pawn get there?', '¿Cómo llegó tu peón ahí?'],
      ['Вітаю з перетворенням!', 'Congrats on the promotion!', '¡Felicidades por la coronación!'],
    ],
    castle: [
      ['Рокіровка! Я вивчив це вчора!', 'Castling! I learned that yesterday!', '¡Enroque! ¡Lo aprendí ayer!'],
      ['Король сховався, тура вийшла!', 'King hides, rook comes out!', '¡El rey se esconde, sale la torre!'],
      ['Тепер мій король у безпеці. Здається.', 'Now my king is safe. I think.', 'Ahora mi rey está a salvo. Creo.'],
      ['Чух-чух, рокіровка!', 'Choo-choo, castling!', '¡Chu-chu, enroque!'],
    ],
    crown: [
      ['Ура, у мене дамка!', 'Yay, I got a king!', '¡Bien, tengo dama!'],
      ['Моя шашка тепер королева!', 'My piece is a queen now!', '¡Mi ficha ahora es reina!'],
      ['Коронація! Оплески!', 'Coronation! Applause!', '¡Coronación! ¡Aplausos!'],
      ['Вона дійшла! Я так радію!', 'She made it! I’m so happy!', '¡Llegó! ¡Qué alegría!'],
    ],
    crowned: [
      ['Ого, у тебе дамка!', 'Whoa, you got a king!', '¡Uy, tienes dama!'],
      ['Ой, тепер мені страшно…', 'Oh, now I’m scared…', 'Ay, ahora tengo miedo…'],
      ['Красиво дійшов!', 'Nicely done getting there!', '¡Bien llegado!'],
      ['Дамка! Я теж так хочу!', 'A king! I want one too!', '¡Dama! ¡Yo también quiero!'],
    ],
    double: [
      ['Дубль! Дві однакові!', 'A double! Two the same!', '¡Doble! ¡Dos iguales!'],
      ['Ой, дублик!', 'Ooh, a little double!', '¡Uy, un doblecito!'],
      ['Дивись, симетрія!', 'Look, symmetry!', '¡Mira, simetría!'],
      ['Дубль — на щастя!', 'A double for luck!', '¡Un doble para la suerte!'],
    ],
    check: [
      ['Шах! Ой, я правильно сказав?', 'Check! Oops, did I say it right?', '¡Jaque! Uy, ¿lo dije bien?'],
      ['Твій король у небезпеці!', 'Your king is in danger!', '¡Tu rey está en peligro!'],
      ['Шах! Я так довго цього чекав!', 'Check! I waited so long for that!', '¡Jaque! ¡Lo esperé mucho!'],
      ['Ой, а це шах, здається!', 'Ooh, that’s check, I think!', '¡Uy, creo que eso es jaque!'],
    ],
    checked: [
      ['Ой! Мій король!', 'Oh! My king!', '¡Ay! ¡Mi rey!'],
      ['Куди ж мені тікати?', 'Where do I run?', '¿A dónde escapo?'],
      ['Шах? Мені? Страшно!', 'Check? On me? Scary!', '¿Jaque? ¿A mí? ¡Qué miedo!'],
      ['Тримайся, королю!', 'Hang on, king!', '¡Aguanta, rey!'],
    ],
    sink: [
      ['Ура, потопив!', 'Yay, I sank it!', '¡Bien, lo hundí!'],
      ['Буль-буль-буль!', 'Glug glug glug!', '¡Glu, glu, glu!'],
      ['Я влучив аж до дна!', 'I hit it all the way down!', '¡Le di hasta el fondo!'],
      ['Вибач, кораблику!', 'Sorry, little ship!', '¡Perdón, barquito!'],
    ],
    sunk: [
      ['Мій кораблик!', 'My little ship!', '¡Mi barquito!'],
      ['Ой, він потонув…', 'Oh, it sank…', 'Ay, se hundió…'],
      ['Як ти його знайшов?', 'How did you find it?', '¿Cómo lo encontraste?'],
      ['Прощавай, кораблику!', 'Goodbye, little ship!', '¡Adiós, barquito!'],
    ],
    start: [
      ['Привіт! Пограємо? Я тільки вчуся!', "Hi! Let's play? I'm still learning!", '¡Hola! ¿Jugamos? ¡Todavía estoy aprendiendo!'],
      ['Ура, нова гра!', 'Yay, a new game!', '¡Bien, una partida nueva!'],
      ['Будь до мене лагідним, гаразд?', 'Go easy on me, okay?', 'No seas muy duro conmigo, ¿vale?'],
      ['Я приніс щасливий піксель!', 'I brought my lucky pixel!', '¡Traje mi píxel de la suerte!'],
      ['Ну, поїхали!', "Here we go!", '¡Allá vamos!'],
    ],
    move: [
      ['Хм, а якщо так?', 'Hmm, what if like this?', 'Mmm, ¿y si así?'],
      ['Я подумав… і зробив!', 'I thought… and I did it!', 'Lo pensé… ¡y lo hice!'],
      ['Ой, цікаво, що буде далі.', "Ooh, I wonder what's next.", 'Uy, ¿qué pasará ahora?'],
      ['Здається, це добрий хід. Здається.', 'I think that was a good move. I think.', 'Creo que fue una buena jugada. Creo.'],
      ['Тепер твоя черга!', 'Your turn now!', '¡Te toca!'],
    ],
    capture: [
      ['Ой, я щось забрав!', 'Oops, I took something!', '¡Uy, me llevé algo!'],
      ['Ура, вийшло!', 'Yay, it worked!', '¡Bien, funcionó!'],
      ['Я й сам не чекав!', "I didn't expect that myself!", '¡Ni yo me lo esperaba!'],
      ['Вибач, але це моє!', "Sorry, but that's mine now!", 'Perdón, ¡pero eso es mío!'],
      ['Дивись, я вчуся!', "Look, I'm learning!", '¡Mira, estoy aprendiendo!'],
    ],
    ouch: [
      ['Ой-ой-ой!', 'Oh no no no!', '¡Ay, ay, ay!'],
      ['Я цього не бачив…', "I didn't see that…", 'No lo vi venir…'],
      ['Ну от, знову!', 'Oh, not again!', '¡Otra vez no!'],
      ['Ти хитрий!', "You're sneaky!", '¡Qué astuto eres!'],
      ['Запишу собі цей прийом.', "I'm writing that trick down.", 'Voy a apuntar ese truco.'],
    ],
    slow: [
      ['Ти ще думаєш? Я почекаю!', "Still thinking? I'll wait!", '¿Sigues pensando? ¡Te espero!'],
      ['Тік-так… без поспіху!', 'Tick-tock… no rush!', 'Tic-tac… ¡sin prisa!'],
      ['Я поки порахую пікселі.', "I'll count my pixels meanwhile.", 'Mientras, cuento mis píxeles.'],
      ['Агов, ти тут?', 'Hello, are you there?', 'Oye, ¿estás ahí?'],
      ['Хороший хід вартий очікування!', 'A good move is worth the wait!', '¡Una buena jugada vale la espera!'],
    ],
    win: [
      ['Я виграв?! Справді?!', 'I won?! Really?!', '¿¡Gané?! ¿¡En serio?!'],
      ['Ура-ура! Моя перша перемога сьогодні!', 'Hooray! My first win today!', '¡Hurra! ¡Mi primera victoria de hoy!'],
      ['Мені просто пощастило!', 'I just got lucky!', '¡Solo tuve suerte!'],
      ['Дякую за гру, це було весело!', 'Thanks for the game, that was fun!', '¡Gracias por la partida, fue divertido!'],
      ['Ще одну? Будь ласка!', 'One more? Please!', '¿Otra? ¡Por favor!'],
    ],
    loss: [
      ['Ти дуже сильний! Навчиш мене?', "You're so good! Will you teach me?", '¡Eres muy bueno! ¿Me enseñas?'],
      ['Нічого, наступного разу!', "That's okay, next time!", '¡No pasa nada, la próxima!'],
      ['Вітаю! Це було красиво.', 'Congrats! That was beautiful.', '¡Felicidades! Fue precioso.'],
      ['Я ще потренуюсь…', "I'll practise more…", 'Practicaré más…'],
      ['Реванш? Я вже трохи кращий!', "Rematch? I'm a bit better now!", '¿Revancha? ¡Ya soy un poco mejor!'],
    ],
    draw: [
      ['Нічия! Ми обидва молодці!', "A draw! We're both great!", '¡Empate! ¡Los dos somos geniales!'],
      ['Порівну — це теж чудово.', "Even — that's great too.", 'Igualados, también está genial.'],
      ['Ніхто не програв, ура!', 'Nobody lost, yay!', '¡Nadie perdió, bien!'],
      ['Зіграємо ще, щоб дізнатися, хто кращий?', "Play again to see who's better?", '¿Jugamos otra para ver quién es mejor?'],
      ['Оце так рівна гра!', 'What an even game!', '¡Qué partida tan pareja!'],
    ],
  },
  nova: {
    passant: [
      ['Взяття на проході. Правило є правило.', 'En passant. Rules are rules.', 'Captura al paso. Las reglas son las reglas.'],
      ['Ти дав мені цей шанс.', 'You gave me that chance.', 'Me diste esa oportunidad.'],
      ['Рідкісний хід. Доречний.', 'A rare move. A fitting one.', 'Una jugada rara. Y oportuna.'],
      ['Пішак за пішака — точніше, мій за твого.', 'Pawn for pawn — well, mine for yours.', 'Peón por peón, bueno, el mío por el tuyo.'],
    ],
    passanted: [
      ['Взяття на проході. Влучно.', 'En passant. Sharp.', 'Captura al paso. Preciso.'],
      ['Я це не врахувала.', 'I missed that.', 'No lo tuve en cuenta.'],
      ['Знання правил — сила.', 'Knowing the rules is power.', 'Conocer las reglas es poder.'],
      ['Гарно помічено.', 'Nicely spotted.', 'Bien visto.'],
    ],
    promote: [
      ['Перетворення. Нова фігура в грі.', 'Promotion. A new piece in play.', 'Coronación. Una pieza nueva en juego.'],
      ['Пішак завершив свій шлях.', 'The pawn finished its journey.', 'El peón terminó su viaje.'],
      ['Сили зміщуються на мою користь.', 'The balance shifts my way.', 'El equilibrio se inclina a mi favor.'],
      ['Терпіння винагороджується.', 'Patience pays off.', 'La paciencia tiene premio.'],
    ],
    promoted: [
      ['Твій пішак дійшов. Заслужено.', 'Your pawn made it. Deserved.', 'Tu peón llegó. Merecido.'],
      ['Я мала це зупинити раніше.', 'I should have stopped that earlier.', 'Debí detenerlo antes.'],
      ['Нова фігура — новий план.', 'A new piece, a new plan.', 'Pieza nueva, plan nuevo.'],
      ['Сильно зіграно.', 'Strongly played.', 'Bien jugado.'],
    ],
    castle: [
      ['Рокіровка. Король у безпеці.', 'Castling. The king is safe.', 'Enroque. El rey está a salvo.'],
      ['Класичне рішення.', 'A classic choice.', 'Una decisión clásica.'],
      ['Тура в гру, король у сховок.', 'Rook in play, king tucked away.', 'Torre en juego, rey protegido.'],
      ['Структура зміцнена.', 'Structure reinforced.', 'Estructura reforzada.'],
    ],
    crown: [
      ['Дамка. Тепер у мене більше варіантів.', 'A king. More options for me now.', 'Dama. Ahora tengo más opciones.'],
      ['Шашку проведено до кінця.', 'Piece taken all the way.', 'Ficha llevada hasta el final.'],
      ['Підсилення отримано.', 'Reinforcement received.', 'Refuerzo recibido.'],
      ['Довгий шлях — заслужена нагорода.', 'A long road, a fair reward.', 'Un largo camino, una recompensa justa.'],
    ],
    crowned: [
      ['Дамка в тебе. Добре проведено.', 'You have a king. Well played.', 'Tienes dama. Bien jugado.'],
      ['Я мала це зупинити.', 'I should have stopped that.', 'Debí detenerlo.'],
      ['Тепер гра стане складнішою.', 'The game gets harder now.', 'Ahora la partida se complica.'],
      ['Сильний хід.', 'A strong move.', 'Una jugada fuerte.'],
    ],
    double: [
      ['Дубль.', 'A double.', 'Un doble.'],
      ['Дубль — і обидва кінці під контролем.', 'A double — both ends under control.', 'Un doble, y los dos extremos bajo control.'],
      ['Позбуваюся важкої кістки.', 'Getting rid of a heavy tile.', 'Me deshago de una ficha pesada.'],
      ['Симетричний хід.', 'A symmetric move.', 'Una jugada simétrica.'],
    ],
    check: [
      ['Шах.', 'Check.', 'Jaque.'],
      ['Шах. Подумай уважно.', 'Check. Think carefully.', 'Jaque. Piénsalo bien.'],
      ['Король під ударом.', 'Your king is under attack.', 'Tu rey está bajo ataque.'],
      ['Шах. Вибір у тебе невеликий.', 'Check. You don’t have many choices.', 'Jaque. No tienes muchas opciones.'],
    ],
    checked: [
      ['Шах. Помічено.', 'Check. Noted.', 'Jaque. Anotado.'],
      ['Влучно. Захищаюсь.', 'Precise. Defending.', 'Preciso. Me defiendo.'],
      ['Мій король знайде вихід.', 'My king will find a way.', 'Mi rey encontrará una salida.'],
      ['Гарна атака.', 'A nice attack.', 'Un buen ataque.'],
    ],
    sink: [
      ['Корабель потоплено.', 'Ship sunk.', 'Barco hundido.'],
      ['Розрахунок підтвердився.', 'The calculation was right.', 'El cálculo era correcto.'],
      ['Один менше.', 'One fewer.', 'Uno menos.'],
      ['Квадрат за квадратом — і на дно.', 'Square by square — and down it goes.', 'Casilla a casilla, y al fondo.'],
    ],
    sunk: [
      ['Втрата прийнята.', 'Loss accepted.', 'Pérdida aceptada.'],
      ['Точна стрільба.', 'Accurate shooting.', 'Tiro preciso.'],
      ['Ти добре прочитав моє море.', 'You read my sea well.', 'Leíste bien mi mar.'],
      ['Перегрупуюсь.', 'Regrouping.', 'Me reagrupo.'],
    ],
    start: [
      ['Вітаю. Гарної гри.', 'Hello. Have a good game.', 'Hola. Que tengas una buena partida.'],
      ['Я готова. Твій перший хід визначить тон.', "I'm ready. Your first move sets the tone.", 'Estoy lista. Tu primera jugada marcará el tono.'],
      ['Подивимося, що ти вмієш.', "Let's see what you can do.", 'Veamos de qué eres capaz.'],
      ['Спокій і увага — і все вийде.', 'Calm and focus — and it will work out.', 'Calma y atención, y todo saldrá bien.'],
      ['Рада грі з тобою.', 'Glad to play with you.', 'Me alegra jugar contigo.'],
    ],
    move: [
      ['Цікава позиція.', 'An interesting position.', 'Una posición interesante.'],
      ['Розрахунок завершено.', 'Calculation complete.', 'Cálculo terminado.'],
      ['Я бачу кілька варіантів.', 'I see a few options.', 'Veo varias opciones.'],
      ['Спокійний хід — теж хід.', 'A quiet move is still a move.', 'Una jugada tranquila sigue siendo una jugada.'],
      ['Твоя черга. Не поспішай.', 'Your turn. Take your time.', 'Te toca. Tómate tu tiempo.'],
    ],
    capture: [
      ['Логічне продовження.', 'A logical follow-up.', 'Una continuación lógica.'],
      ['Ти залишив це без захисту.', 'You left that undefended.', 'Lo dejaste sin defensa.'],
      ['Невелика перевага — моя.', 'A small advantage — mine.', 'Una pequeña ventaja, para mí.'],
      ['Так і було задумано.', 'That was the plan.', 'Ese era el plan.'],
      ['Уважніше до слабких місць.', 'Watch your weak spots.', 'Cuida tus puntos débiles.'],
    ],
    ouch: [
      ['Добре помічено.', 'Well spotted.', 'Bien visto.'],
      ['Я це недооцінила.', 'I underestimated that.', 'Lo subestimé.'],
      ['Влучно. Перераховую.', 'Sharp. Recalculating.', 'Preciso. Recalculando.'],
      ['Гарний удар.', 'A nice blow.', 'Buen golpe.'],
      ['Цікаво. Ти граєш краще, ніж я думала.', "Interesting. You play better than I thought.", 'Interesante. Juegas mejor de lo que pensaba.'],
    ],
    slow: [
      ['Добре, що думаєш. Я зачекаю.', "Good that you think. I'll wait.", 'Bien que lo pienses. Esperaré.'],
      ['Складне рішення?', 'A tough decision?', '¿Una decisión difícil?'],
      ['Порада: подивись на весь стіл.', 'A tip: look at the whole board.', 'Un consejo: mira todo el tablero.'],
      ['Час — теж ресурс.', 'Time is a resource too.', 'El tiempo también es un recurso.'],
      ['Я не тисну. Просто нагадую.', "I'm not pushing. Just a reminder.", 'No te presiono. Solo te lo recuerdo.'],
    ],
    win: [
      ['Дякую за гру. Ти добре тримався.', 'Thanks for the game. You held on well.', 'Gracias por la partida. Aguantaste bien.'],
      ['Партію завершено на мою користь.', 'The game ends in my favour.', 'La partida termina a mi favor.'],
      ['Поразка — найкращий учитель.', 'A loss is the best teacher.', 'Una derrota es la mejor maestra.'],
      ['Ти ріс із кожним ходом.', 'You grew with every move.', 'Mejoraste con cada jugada.'],
      ['Ще партію? Я відкрита до реваншу.', "Another game? I'm open to a rematch.", '¿Otra partida? Acepto la revancha.'],
    ],
    loss: [
      ['Чиста перемога. Вітаю.', 'A clean win. Congratulations.', 'Una victoria limpia. Felicidades.'],
      ['Ти грав точніше за мене.', 'You played more precisely than me.', 'Jugaste con más precisión que yo.'],
      ['Я врахую цей урок.', "I'll take this lesson into account.", 'Tendré en cuenta esta lección.'],
      ['Заслужено.', 'Well deserved.', 'Merecido.'],
      ['Дякую. Мені було цікаво.', 'Thank you. That was interesting.', 'Gracias. Fue interesante.'],
    ],
    draw: [
      ['Нічия. Справедливо.', 'A draw. Fair.', 'Tablas. Justo.'],
      ['Рівна гра — гарний результат.', 'An even game — a good result.', 'Una partida pareja, buen resultado.'],
      ['Ніхто не помилився достатньо.', 'Nobody made a big enough mistake.', 'Nadie se equivocó lo suficiente.'],
      ['Баланс збережено.', 'Balance kept.', 'Equilibrio mantenido.'],
      ['Розіграємо вирішальну?', 'Shall we play a decider?', '¿Jugamos la decisiva?'],
    ],
  },
  rex: {
    passant: [
      ['На проході! Не чекав, га?', 'En passant! Didn’t see that coming, huh?', '¡Al paso! No te lo esperabas, ¿eh?'],
      ['Профі знають усі правила!', 'Pros know every rule!', '¡Los profesionales conocen todas las reglas!'],
      ['Пройти повз мене? Не вийде!', 'Sneak past me? Not happening!', '¿Pasar a mi lado? ¡Ni hablar!'],
      ['Ха! Класика!', 'Ha! A classic!', '¡Ja! ¡Un clásico!'],
    ],
    passanted: [
      ['Що?! На проході?!', 'What?! En passant?!', '¿¡Qué?! ¿¡Al paso?!'],
      ['Ну ти й хитрун!', 'You sneaky one!', '¡Qué tramposillo!'],
      ['Гаразд, правило знаєш. Респект.', 'Okay, you know the rule. Respect.', 'Vale, conoces la regla. Respeto.'],
      ['Я спеціально перевіряв, чи ти знаєш!', 'I was testing if you knew it!', '¡Solo comprobaba si lo sabías!'],
    ],
    promote: [
      ['НОВИЙ ФЕРЗЬ! Тремти!', 'A NEW QUEEN! Tremble!', '¡UNA REINA NUEVA! ¡Tiembla!'],
      ['Мій пішак — чемпіон!', 'My pawn is a champion!', '¡Mi peón es un campeón!'],
      ['Тепер у мене армія!', 'Now I have an army!', '¡Ahora tengo un ejército!'],
      ['Коронація! Як і належить!', 'Coronation! As it should be!', '¡Coronación! ¡Como debe ser!'],
    ],
    promoted: [
      ['Ферзь? Пощастило.', 'A queen? Lucky.', '¿Una reina? Qué suerte.'],
      ['Нічого, я її з’їм.', 'No matter, I’ll take it.', 'No importa, me la como.'],
      ['Як ти туди проліз?!', 'How did you sneak there?!', '¿¡Cómo te colaste ahí?!'],
      ['Гаразд, ти мене розізлив!', 'Fine, now I’m mad!', '¡Vale, ahora estoy enfadado!'],
    ],
    castle: [
      ['Рокіровка! Мій король у фортеці!', 'Castling! My king is in a fortress!', '¡Enroque! ¡Mi rey está en una fortaleza!'],
      ['Спробуй тепер дістати!', 'Try to reach him now!', '¡Intenta alcanzarlo ahora!'],
      ['Фортеця побудована. Твій хід, бідолахо.', 'Fortress built. Your move, poor thing.', 'Fortaleza construida. Te toca, pobre.'],
      ['Профі завжди рокіруються.', 'Pros always castle.', 'Los profesionales siempre enrocan.'],
    ],
    crown: [
      ['ДАМКА! Тремти!', 'KING ME! Tremble!', '¡DAMA! ¡Tiembla!'],
      ['Моя королева на троні!', 'My queen is on the throne!', '¡Mi reina está en el trono!'],
      ['Тепер я непереможний!', 'Now I’m unstoppable!', '¡Ahora soy imparable!'],
      ['Коронація чемпіона!', 'The champion’s coronation!', '¡La coronación del campeón!'],
    ],
    crowned: [
      ['Дамка? Пощастило.', 'A king? Lucky.', '¿Dama? Qué suerte.'],
      ['Нічого, я її з’їм.', 'No matter, I’ll eat it.', 'No importa, me la como.'],
      ['Хм. Непогано. Але ні.', 'Hm. Not bad. But no.', 'Mmm. No está mal. Pero no.'],
      ['Я дозволив. Навмисно.', 'I let that happen. On purpose.', 'Lo permití. A propósito.'],
    ],
    double: [
      ['Дубль! Подвійна сила!', 'A double! Double power!', '¡Doble! ¡Doble poder!'],
      ['Бах — дубль!', 'Bam — a double!', '¡Pum, un doble!'],
      ['Двічі по шість? Ні, двічі краще за тебе!', 'Double six? No, twice better than you!', '¿Doble seis? ¡No, el doble de bueno que tú!'],
      ['Ось як кладуть дублі!', 'That’s how doubles are played!', '¡Así se ponen los dobles!'],
    ],
    check: [
      ['ШАХ! Тремти!', 'CHECK! Tremble!', '¡JAQUE! ¡Tiembla!'],
      ['Король у пастці!', 'Your king is trapped!', '¡Tu rey está atrapado!'],
      ['Шах! І це лише початок.', 'Check! And that’s just the start.', '¡Jaque! Y esto es solo el principio.'],
      ['Тікай, королю, тікай!', 'Run, king, run!', '¡Corre, rey, corre!'],
    ],
    checked: [
      ['Шах мені? Сміливо!', 'Check on me? Bold!', '¿Jaque a mí? ¡Qué valiente!'],
      ['Подряпина. Не більше.', 'Just a scratch.', 'Solo un rasguño.'],
      ['Ну все, ти мене розлютив!', 'That’s it, you made me mad!', '¡Ya está, me enfadaste!'],
      ['Мій король не боїться!', 'My king isn’t scared!', '¡Mi rey no tiene miedo!'],
    ],
    sink: [
      ['Бум! На дно!', 'Boom! To the bottom!', '¡Bum! ¡Al fondo!'],
      ['Ще один у мою колекцію!', 'Another for my collection!', '¡Otro para mi colección!'],
      ['Твій флот тане!', 'Your fleet is melting!', '¡Tu flota se derrite!'],
      ['Капітане, ваш корабель — усе!', 'Captain, your ship is done!', '¡Capitán, su barco está acabado!'],
    ],
    sunk: [
      ['Що?! Мій крейсер?!', 'What?! My cruiser?!', '¿¡Qué?! ¿¡Mi crucero?!'],
      ['Пощастило тобі.', 'Lucky you.', 'Qué suerte tienes.'],
      ['Нічого, у мене ще є!', 'No matter, I have more!', '¡No importa, tengo más!'],
      ['Ти за це заплатиш!', 'You’ll pay for that!', '¡Me las pagarás!'],
    ],
    start: [
      ['Готуйся програвати!', 'Get ready to lose!', '¡Prepárate para perder!'],
      ['Ох, ще один суперник. Почнімо.', "Oh, another challenger. Let's go.", 'Oh, otro rival. Empecemos.'],
      ['Я ще ні разу не програвав. Ну, майже.', "I've never lost. Well, almost.", 'Nunca he perdido. Bueno, casi.'],
      ['Покажи, на що здатен!', 'Show me what you got!', '¡Muéstrame lo que tienes!'],
      ['Ставлю на себе!', "I'm betting on me!", '¡Apuesto por mí!'],
    ],
    move: [
      ['Твій хід. Якщо наважишся.', 'Your move. If you dare.', 'Tu turno. Si te atreves.'],
      ['Бачив? Отак грають профі.', "Saw that? That's how pros play.", '¿Viste? Así juegan los profesionales.'],
      ['Нудно… давай швидше.', 'Boring… come on, faster.', 'Aburrido… vamos, más rápido.'],
      ['Цікавий хід! Мій, звісно.', 'Interesting move! Mine, of course.', '¡Jugada interesante! La mía, claro.'],
      ['Я вже бачу перемогу.', 'I can already see my win.', 'Ya veo mi victoria.'],
    ],
    capture: [
      ['Ха! Моє!', 'Ha! Mine!', '¡Ja! ¡Mío!'],
      ['Дякую за подарунок!', 'Thanks for the gift!', '¡Gracias por el regalo!'],
      ['Ще одне в мою колекцію.', 'Another one for my collection.', 'Otro para mi colección.'],
      ['Ти що, роздаєш?', 'Are you giving things away?', '¿Estás regalando cosas?'],
      ['Бум! Ось так!', 'Boom! Like that!', '¡Bum! ¡Así!'],
    ],
    ouch: [
      ['Що?! Звідки?!', 'What?! Where did that come from?!', '¿¡Qué?! ¿¡De dónde salió eso?!'],
      ['Пощастило тобі, от і все.', 'You got lucky, that’s all.', 'Tuviste suerte, nada más.'],
      ['Гаразд, це було непогано.', 'Okay, that was not bad.', 'Vale, no estuvo mal.'],
      ['Я дозволив. Навмисно. Так.', 'I let you. On purpose. Yes.', 'Te dejé. A propósito. Sí.'],
      ['Ну все, тепер я злий!', "That's it, now I'm angry!", '¡Se acabó, ahora estoy enfadado!'],
    ],
    slow: [
      ['Агов, я тут старію!', "Hey, I'm getting old here!", '¡Oye, aquí me hago viejo!'],
      ['Боїшся ходити?', 'Scared to move?', '¿Te da miedo mover?'],
      ['Думай-думай, не допоможе!', "Think all you want, it won't help!", '¡Piensa lo que quieras, no te servirá!'],
      ['Я встиг би вже три партії зіграти.', "I could've played three games by now.", 'Ya podría haber jugado tres partidas.'],
      ['Хід, будь ласка. Сьогодні.', 'A move, please. Today.', 'Una jugada, por favor. Hoy.'],
    ],
    win: [
      ['Перемога! Як я і казав.', 'Victory! Just like I said.', '¡Victoria! Como dije.'],
      ['Не засмучуйся, я просто дуже добрий.', "Don't be sad, I'm just really good.", 'No te pongas triste, es que soy muy bueno.'],
      ['Чемпіон — це я!', "I'm the champion!", '¡El campeón soy yo!'],
      ['Гарна спроба. Але ні.', 'Nice try. But no.', 'Buen intento. Pero no.'],
      ['Хочеш реванш? Давай, мені не шкода.', "Want a rematch? Sure, I don't mind.", '¿Quieres la revancha? Venga, no me importa.'],
    ],
    loss: [
      ['Що?! Це був розминочний раунд!', 'What?! That was a warm-up round!', '¿¡Qué?! ¡Era una ronda de calentamiento!'],
      ['Гаразд… ти сильний. Цього разу.', 'Fine… you’re strong. This time.', 'Vale… eres fuerte. Esta vez.'],
      ['Реванш. Негайно.', 'Rematch. Right now.', 'Revancha. Ahora mismo.'],
      ['Повага. Справжня повага.', 'Respect. Real respect.', 'Respeto. Respeto de verdad.'],
      ['Я тебе запам’ятав!', "I'll remember you!", '¡Me acordaré de ti!'],
    ],
    draw: [
      ['Нічия? Мене таке не влаштовує!', "A draw? That doesn't work for me!", '¿Empate? ¡Eso no me vale!'],
      ['Ти вислизнув. Поки що.', 'You slipped away. For now.', 'Te escapaste. Por ahora.'],
      ['Ще одну, і я тебе дотисну!', "One more and I'll finish you!", '¡Una más y te gano!'],
      ['Рівно? Ненавиджу рівно.', 'Even? I hate even.', '¿Igualados? Odio los empates.'],
      ['Добре, ти гідний суперник.', "Fine, you're a worthy rival.", 'Vale, eres un rival digno.'],
    ],
  },
  mila: {
    passant: [
      ['Вибач, це взяття на проході!', 'Sorry, that’s en passant!', '¡Perdona, es captura al paso!'],
      ['Є таке правило, я тобі покажу!', 'There’s such a rule, let me show you!', '¡Existe esa regla, te la enseño!'],
      ['Пішачок проходив повз — і ой!', 'A little pawn passed by — and oops!', 'Un peoncito pasó y… ¡uy!'],
      ['Не засмучуйся, це хитре правило!', 'Don’t be sad, it’s a tricky rule!', '¡No te pongas triste, es una regla difícil!'],
    ],
    passanted: [
      ['Браво, ти знаєш взяття на проході!', 'Bravo, you know en passant!', '¡Bravo, conoces la captura al paso!'],
      ['Ох, який гарний хід!', 'Oh, what a lovely move!', '¡Ay, qué jugada tan bonita!'],
      ['Ти справжній знавець!', 'You’re a real expert!', '¡Eres todo un experto!'],
      ['Мене спіймали!', 'You caught me!', '¡Me pillaste!'],
    ],
    promote: [
      ['Мій пішачок став ферзем!', 'My little pawn became a queen!', '¡Mi peoncito se hizo reina!'],
      ['Яке перетворення!', 'What a transformation!', '¡Qué transformación!'],
      ['Вона так старалась!', 'She tried so hard!', '¡Se esforzó tanto!'],
      ['Не хвилюйся, ти теж так зможеш!', 'Don’t worry, you can do it too!', '¡No te preocupes, tú también puedes!'],
    ],
    promoted: [
      ['Вітаю з новим ферзем!', 'Congrats on your new queen!', '¡Felicidades por tu nueva reina!'],
      ['Ти так гарно провів пішака!', 'You led that pawn so well!', '¡Llevaste muy bien el peón!'],
      ['Ох, тепер ти дуже сильний!', 'Oh, now you’re very strong!', '¡Ay, ahora eres muy fuerte!'],
      ['Браво! Заслужено!', 'Bravo! Well deserved!', '¡Bravo! ¡Merecido!'],
    ],
    castle: [
      ['Рокіровка, щоб королю було затишно.', 'Castling, so the king feels cosy.', 'Enroque, para que el rey esté cómodo.'],
      ['Король у безпеці, можна грати далі!', 'King is safe, let’s keep playing!', '¡Rey a salvo, sigamos jugando!'],
      ['Маленька рокіровка для спокою.', 'A little castling for peace of mind.', 'Un pequeño enroque para estar tranquila.'],
      ['Порада: рокіровка — гарна звичка!', 'Tip: castling is a good habit!', 'Consejo: ¡enrocar es un buen hábito!'],
    ],
    crown: [
      ['Ой, у мене дамка!', 'Oh, I got a king!', '¡Ay, tengo dama!'],
      ['Вона так старалась дійти!', 'She tried so hard to get there!', '¡Se esforzó mucho para llegar!'],
      ['Дамочка готова!', 'My queen is ready!', '¡Mi damita está lista!'],
      ['Не хвилюйся, ти теж зможеш!', 'Don’t worry, you can too!', '¡No te preocupes, tú también puedes!'],
    ],
    crowned: [
      ['Браво, дамка!', 'Bravo, a king!', '¡Bravo, una dama!'],
      ['Ти так гарно провів шашку!', 'You led that piece so nicely!', '¡Llevaste muy bien la ficha!'],
      ['Вітаю з коронацією!', 'Congrats on the coronation!', '¡Felicidades por la coronación!'],
      ['Ох, тепер ти сильніший!', 'Oh, now you’re stronger!', '¡Ay, ahora eres más fuerte!'],
    ],
    double: [
      ['Дубль! Як гарно!', 'A double! How pretty!', '¡Un doble! ¡Qué bonito!'],
      ['Кладу дублик.', 'Placing a little double.', 'Pongo un doblecito.'],
      ['Дві однакові половинки — як друзі!', 'Two matching halves, like friends!', '¡Dos mitades iguales, como amigos!'],
      ['Дубль на удачу нам обом!', 'A double for luck to us both!', '¡Un doble de suerte para los dos!'],
    ],
    check: [
      ['Шах! Обережно з королем!', 'Check! Careful with your king!', '¡Jaque! ¡Cuidado con tu rey!'],
      ['Вибач, але це шах!', 'Sorry, but that’s check!', 'Perdón, ¡pero es jaque!'],
      ['Шах. Ти впораєшся!', 'Check. You can handle it!', 'Jaque. ¡Tú puedes!'],
      ['Подивись, де твій король!', 'Look where your king is!', '¡Mira dónde está tu rey!'],
    ],
    checked: [
      ['Ой, гарний шах!', 'Oh, a lovely check!', '¡Ay, qué buen jaque!'],
      ['Ти мене налякав!', 'You scared me!', '¡Me asustaste!'],
      ['Браво, гарна атака!', 'Bravo, a nice attack!', '¡Bravo, buen ataque!'],
      ['Мій король ховається!', 'My king is hiding!', '¡Mi rey se esconde!'],
    ],
    sink: [
      ['Вибач, кораблик потонув!', 'Sorry, the ship sank!', '¡Perdón, el barco se hundió!'],
      ['Не сумуй, у тебе ще є!', 'Don’t be sad, you have more!', '¡No estés triste, tienes más!'],
      ['Ой, я влучила!', 'Oh, I hit it!', '¡Ay, le di!'],
      ['Тримайся, капітане!', 'Hang in there, captain!', '¡Aguanta, capitán!'],
    ],
    sunk: [
      ['Влучно! Молодець!', 'Great shot! Well done!', '¡Buen tiro! ¡Muy bien!'],
      ['Ти знайшов його!', 'You found it!', '¡Lo encontraste!'],
      ['Ох, мій корабель!', 'Oh, my ship!', '¡Ay, mi barco!'],
      ['Чесна перемога в цьому бою!', 'A fair win in this battle!', '¡Una victoria justa en esta batalla!'],
    ],
    start: [
      ['Привіт! Хай щастить нам обом!', 'Hi! Good luck to us both!', '¡Hola! ¡Suerte a los dos!'],
      ['Я рада, що ти тут.', "I'm happy you're here.", 'Me alegra que estés aquí.'],
      ['Головне — отримати задоволення!', 'The main thing is to have fun!', '¡Lo importante es divertirse!'],
      ['Починай, коли будеш готовий.', "Start whenever you're ready.", 'Empieza cuando quieras.'],
      ['Ти впораєшся, я вірю!', 'You can do it, I believe in you!', '¡Tú puedes, creo en ti!'],
    ],
    move: [
      ['Твоя черга, ти молодець!', "Your turn, you're doing great!", '¡Te toca, lo haces genial!'],
      ['Я зробила свій хід.', "I've made my move.", 'Ya hice mi jugada.'],
      ['Гарно граємо, правда?', "We're playing nicely, aren't we?", 'Estamos jugando bien, ¿verdad?'],
      ['Подивись уважно, там є щось цікаве.', "Look closely, there's something interesting.", 'Mira bien, hay algo interesante.'],
      ['Мені подобається ця гра.', 'I like this game.', 'Me gusta esta partida.'],
    ],
    capture: [
      ['Ой, вибач, я мусила!', 'Oh, sorry, I had to!', '¡Ay, perdona, tenía que hacerlo!'],
      ['Не засмучуйся, все ще попереду!', "Don't worry, there's a lot left!", '¡No te preocupes, queda mucho!'],
      ['Тепер будь уважнішим, гаразд?', 'Be more careful now, okay?', 'Ahora ten más cuidado, ¿vale?'],
      ['Це лише одна дрібничка.', "It's just one little thing.", 'Es solo una cosita.'],
      ['Ти все одно граєш гарно!', "You're still playing well!", '¡Igual juegas bien!'],
    ],
    ouch: [
      ['Ого, який гарний хід!', 'Wow, what a lovely move!', '¡Vaya, qué jugada tan bonita!'],
      ['Браво! Я навіть не помітила.', "Bravo! I didn't even notice.", '¡Bravo! Ni me di cuenta.'],
      ['Ти вчишся дуже швидко!', "You're learning so fast!", '¡Aprendes muy rápido!'],
      ['Чесно заслужено!', 'Fair and square!', '¡Bien merecido!'],
      ['Ох, ти мене спіймав!', 'Oh, you got me!', '¡Ay, me pillaste!'],
    ],
    slow: [
      ['Не поспішай, я поруч.', "Take your time, I'm here.", 'Sin prisa, aquí estoy.'],
      ['Думаєш? Це добре!', "Thinking? That's good!", '¿Pensando? ¡Eso está bien!'],
      ['Підказка: шукай найбезпечніший хід.', 'A hint: look for the safest move.', 'Una pista: busca la jugada más segura.'],
      ['Видихни. Все гаразд.', "Breathe out. It's all fine.", 'Respira. Todo está bien.'],
      ['Я вірю у твій наступний хід!', 'I believe in your next move!', '¡Confío en tu próxima jugada!'],
    ],
    win: [
      ['Дякую за гру! Ти був чудовий.', 'Thanks for the game! You were great.', '¡Gracias por la partida! Estuviste genial.'],
      ['Цього разу я, а наступного — ти!', 'This time me, next time you!', '¡Esta vez yo, la próxima tú!'],
      ['Ти майже виграв, чесно!', 'You almost won, honestly!', '¡Casi ganas, de verdad!'],
      ['Мені сподобалося грати з тобою.', 'I loved playing with you.', 'Me encantó jugar contigo.'],
      ['Зіграємо ще? Ти точно зможеш!', 'Play again? You can surely do it!', '¿Jugamos otra? ¡Seguro que puedes!'],
    ],
    loss: [
      ['Вітаю! Ти заслужив!', 'Congrats! You earned it!', '¡Felicidades! ¡Te lo ganaste!'],
      ['Ура тобі! Це було чудово.', 'Hooray for you! That was wonderful.', '¡Bien por ti! Fue maravilloso.'],
      ['Я так рада за тебе!', "I'm so happy for you!", '¡Me alegro mucho por ti!'],
      ['Ти граєш усе краще!', "You're getting better and better!", '¡Cada vez juegas mejor!'],
      ['Дякую за гарну гру!', 'Thank you for a lovely game!', '¡Gracias por una partida tan bonita!'],
    ],
    draw: [
      ['Нічия — значить, ми обидва виграли!', 'A draw — so we both won!', 'Empate: ¡los dos ganamos!'],
      ['Яка дружня гра!', 'What a friendly game!', '¡Qué partida tan amistosa!'],
      ['Порівну, як справжні друзі.', 'Even, like true friends.', 'Igualados, como buenos amigos.'],
      ['Мені було дуже приємно.', 'It was really nice.', 'Fue muy agradable.'],
      ['Ще разок?', 'One more?', '¿Otra más?'],
    ],
  },
  bolt: {
    passant: [
      ['Вжух — на проході!', 'Whoosh — en passant!', '¡Zuum, al paso!'],
      ['Блискавично перехопив!', 'Intercepted at lightning speed!', '¡Interceptado a la velocidad del rayo!'],
      ['Пройти повз блискавку? Ні!', 'Sneak past lightning? No way!', '¿Pasar junto al rayo? ¡Nada de eso!'],
      ['Бзз! Попався!', 'Bzz! Got you!', '¡Bzz! ¡Te pillé!'],
    ],
    passanted: [
      ['Ай! Перехопили!', 'Ouch! Intercepted!', '¡Ay! ¡Interceptado!'],
      ['Швидкий ти!', 'You’re fast!', '¡Qué rápido eres!'],
      ['Коротке замикання!', 'Short circuit!', '¡Cortocircuito!'],
      ['Нічого, відіграюсь!', 'No worries, I’ll get it back!', '¡No pasa nada, lo recupero!'],
    ],
    promote: [
      ['Турбо-ферзь готовий!', 'Turbo queen ready!', '¡Reina turbo lista!'],
      ['Апгрейд пішака! Бззз!', 'Pawn upgrade! Bzzz!', '¡Mejora de peón! ¡Bzzz!'],
      ['Повна потужність!', 'Full power!', '¡A toda potencia!'],
      ['Йухуу, перетворення!', 'Woo-hoo, promotion!', '¡Yuju, coronación!'],
    ],
    promoted: [
      ['Ого, твій ферзь іскрить!', 'Whoa, your queen is sparking!', '¡Guau, tu reina echa chispas!'],
      ['Напруга росте!', 'The voltage is rising!', '¡Sube el voltaje!'],
      ['Швидко ти дійшов!', 'You got there fast!', '¡Llegaste rápido!'],
      ['Перезаряджаюсь для відповіді!', 'Recharging to strike back!', '¡Recargando para responder!'],
    ],
    castle: [
      ['Блискавична рокіровка!', 'Lightning castling!', '¡Enroque relámpago!'],
      ['Вжух — і король сховався!', 'Whoosh — king’s hidden!', '¡Zuum, el rey escondido!'],
      ['Тура на старт!', 'Rook to the start line!', '¡Torre a la línea de salida!'],
      ['Захист заряджено!', 'Defence charged!', '¡Defensa cargada!'],
    ],
    crown: [
      ['Дамка! Повна потужність!', 'King me! Full power!', '¡Dama! ¡A toda potencia!'],
      ['Бззз! Апгрейд!', 'Bzzz! Upgrade!', '¡Bzzz! ¡Mejora!'],
      ['Турбо-шашка готова!', 'Turbo piece ready!', '¡Ficha turbo lista!'],
      ['Йухуу, коронація!', 'Woo-hoo, coronation!', '¡Yuju, coronación!'],
    ],
    crowned: [
      ['Ого, швидко ти!', 'Whoa, you’re fast!', '¡Guau, qué rápido!'],
      ['Твоя дамка іскрить!', 'Your king is sparking!', '¡Tu dama echa chispas!'],
      ['Ай, напруга росте!', 'Ouch, the voltage is rising!', '¡Ay, sube el voltaje!'],
      ['Нічого, я перезаряджусь!', 'No worries, I’ll recharge!', '¡No pasa nada, me recargo!'],
    ],
    double: [
      ['Дубль! Подвійний заряд!', 'A double! Double charge!', '¡Doble! ¡Doble carga!'],
      ['Бах-бах — дубль!', 'Bang-bang — a double!', '¡Bang, bang, un doble!'],
      ['Дві іскри разом!', 'Two sparks at once!', '¡Dos chispas a la vez!'],
      ['Швидкий дубль!', 'Quick double!', '¡Doble rápido!'],
    ],
    check: [
      ['Шах-шах-шах!', 'Check-check-check!', '¡Jaque, jaque, jaque!'],
      ['Розряд у короля!', 'A shock to the king!', '¡Descarga al rey!'],
      ['Блискавичний шах!', 'Lightning check!', '¡Jaque relámpago!'],
      ['Бзз! Шах!', 'Bzz! Check!', '¡Bzz! ¡Jaque!'],
    ],
    checked: [
      ['Ай! Удар струмом!', 'Ouch! A shock!', '¡Ay! ¡Un calambre!'],
      ['Короля атакують!', 'The king is under attack!', '¡Atacan al rey!'],
      ['Швидко ховаюсь!', 'Hiding fast!', '¡Me escondo rápido!'],
      ['Перезарядка оборони!', 'Recharging defence!', '¡Recargando la defensa!'],
    ],
    sink: [
      ['Бабах! Потоплено!', 'Ka-boom! Sunk!', '¡Pum! ¡Hundido!'],
      ['Блискавка в ціль!', 'Lightning on target!', '¡Rayo en el blanco!'],
      ['Ще один! Швидше!', 'Another one! Faster!', '¡Otro! ¡Más rápido!'],
      ['Йухуу, на дно!', 'Woo-hoo, to the bottom!', '¡Yuju, al fondo!'],
    ],
    sunk: [
      ['Коротке замикання на борту!', 'Short circuit on board!', '¡Cortocircuito a bordo!'],
      ['Ай, мій корабель!', 'Ouch, my ship!', '¡Ay, mi barco!'],
      ['Швидкий постріл!', 'Quick shot!', '¡Disparo rápido!'],
      ['Нічого, відіграюсь!', 'No worries, I’ll get you back!', '¡No pasa nada, me desquito!'],
    ],
    start: [
      ['Поїхали-поїхали-поїхали!', "Let's go, let's go, let's go!", '¡Vamos, vamos, vamos!'],
      ['Заряджений на сто відсотків!', 'Charged to a hundred percent!', '¡Cargado al cien por cien!'],
      ['Швидко граємо? Я тільки так і вмію!', 'Playing fast? That’s the only way I know!', '¿Jugamos rápido? ¡Es lo único que sé!'],
      ['Блискавка готова!', 'Lightning ready!', '¡Rayo listo!'],
      ['Бззз! Старт!', 'Bzzz! Start!', '¡Bzzz! ¡Empezamos!'],
    ],
    move: [
      ['Раз — і готово!', 'Zap — done!', '¡Zas, listo!'],
      ['Швидше за світло!', 'Faster than light!', '¡Más rápido que la luz!'],
      ['Твій хід, твій хід!', 'Your move, your move!', '¡Tu turno, tu turno!'],
      ['Енергія б’є через край!', 'Energy overflowing!', '¡Energía a tope!'],
      ['Вжух!', 'Whoosh!', '¡Zuum!'],
    ],
    capture: [
      ['Бабах! Попав!', 'Ka-boom! Got it!', '¡Pum! ¡Acerté!'],
      ['Розряд прямо в ціль!', 'A spark right on target!', '¡Descarga directa al blanco!'],
      ['Ще! Ще! Ще!', 'More! More! More!', '¡Más! ¡Más! ¡Más!'],
      ['Блискавично!', 'Lightning fast!', '¡Rapidísimo!'],
      ['Йухуу!', 'Woo-hoo!', '¡Yuju!'],
    ],
    ouch: [
      ['Агов, коротке замикання!', 'Hey, short circuit!', '¡Eh, cortocircuito!'],
      ['Ай, струмом ударило!', 'Ouch, got a shock!', '¡Ay, me dio un calambre!'],
      ['Швидкий ти!', "You're quick!", '¡Qué rápido eres!'],
      ['Перезаряджаюсь…', 'Recharging…', 'Recargando…'],
      ['Нічого, відіграюсь!', "No worries, I'll get it back!", '¡No pasa nada, lo recupero!'],
    ],
    slow: [
      ['Швидше, швидше, швидше!', 'Faster, faster, faster!', '¡Rápido, rápido, rápido!'],
      ['Мої батарейки сідають від очікування!', 'My batteries drain from waiting!', '¡Se me gastan las pilas de esperar!'],
      ['Бзз… бзз… ти тут?', 'Bzz… bzz… you there?', 'Bzz… bzz… ¿estás ahí?'],
      ['Я вже зробив би десять ходів!', "I'd have made ten moves by now!", '¡Yo ya habría hecho diez jugadas!'],
      ['Тисни вже щось!', 'Press something already!', '¡Pulsa algo ya!'],
    ],
    win: [
      ['Перемога зі швидкістю світла!', 'Victory at the speed of light!', '¡Victoria a la velocidad de la luz!'],
      ['Бзззз! Я переміг!', 'Bzzzz! I won!', '¡Bzzzz! ¡Gané!'],
      ['Ніхто не встигає за блискавкою!', 'Nobody can catch lightning!', '¡Nadie atrapa al rayo!'],
      ['Ще одну, швиденько!', 'Another one, quick!', '¡Otra, rapidito!'],
      ['Енергії ще повно! Реванш?', 'Still full of energy! Rematch?', '¡Todavía tengo energía! ¿Revancha?'],
    ],
    loss: [
      ['Ого! Ти швидший за блискавку!', "Whoa! You're faster than lightning!", '¡Guau! ¡Eres más rápido que un rayo!'],
      ['Батарейка сіла… Вітаю!', 'Battery’s dead… Congrats!', 'Se me acabó la batería… ¡Felicidades!'],
      ['Ти мене розрядив!', 'You drained me!', '¡Me descargaste!'],
      ['Круто зіграно!', 'That was awesome play!', '¡Qué partidazo!'],
      ['Реванш! Я вже на зарядці!', "Rematch! I'm already charging!", '¡Revancha! ¡Ya me estoy cargando!'],
    ],
    draw: [
      ['Нічия! Іскри з обох боків!', 'A draw! Sparks on both sides!', '¡Empate! ¡Chispas por ambos lados!'],
      ['Рівна напруга!', 'Equal voltage!', '¡Mismo voltaje!'],
      ['Ще одну, щоб вирішити!', 'One more to settle it!', '¡Otra para decidirlo!'],
      ['Ух, це було напружено!', 'Whew, that was electric!', '¡Uf, qué eléctrico!'],
      ['Ніхто не згорів!', 'Nobody burned out!', '¡Nadie se quemó!'],
    ],
  },
}

/** A line for this bot at this moment, in the reader's language. */
export function botLine(persona: BotPersona['id'], moment: Moment, lang: string, random: () => number = Math.random, name?: string): string {
  // The first lines and the newer ones together; lines that call the player by name only when
  // there's a name to call.
  const all = [...(TALK[persona][moment] ?? []), ...((MORE[persona] as Partial<Record<Moment, readonly Line[]>>)[moment] ?? [])]
  const lines = name ? all : all.filter((l) => !l[0].includes('{{name}}'))
  if (!lines.length) return ''
  const line = lines[Math.floor(random() * lines.length)]!
  const text = lang.startsWith('uk') ? line[0] : lang.startsWith('es') ? line[2] : line[1]
  return name ? text.split('{{name}}').join(name) : text
}

/** Every line, for the tests. */
export const ALL_TALK = TALK
