import type { BotPersona } from './bots'

/**
 * What the bots say during a game, each in its own character, at the moments that matter: the
 * start, an ordinary move, taking something, losing something, the other player thinking long,
 * the end, a check in chess (given or taken) and a ship sunk in sea battle. Every line in Ukrainian, English and Spanish.
 *
 * Pixel — cheerful and curious, still learning. Nova — calm and thoughtful, polite.
 * Rex — cocky and competitive, but a good sport. Mila — kind, cheers the other player on.
 * Bolt — fast and loud, all energy.
 */
export type Moment = 'start' | 'move' | 'capture' | 'ouch' | 'slow' | 'win' | 'loss' | 'draw' | 'check' | 'checked' | 'sink' | 'sunk'
type Line = readonly [uk: string, en: string, es: string]

const TALK: Record<BotPersona['id'], Record<Moment, readonly Line[]>> = {
  pixel: {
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
export function botLine(persona: BotPersona['id'], moment: Moment, lang: string, random: () => number = Math.random): string {
  const lines = TALK[persona][moment]
  const line = lines[Math.floor(random() * lines.length)]!
  return lang.startsWith('uk') ? line[0] : lang.startsWith('es') ? line[2] : line[1]
}

/** Every line, for the tests. */
export const ALL_TALK = TALK
