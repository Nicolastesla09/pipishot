import { normalizeLang } from './i18n.js'

export const WIN_MOODS = [
  'ecstatic',
  'smug',
  'relieved',
  'wink',
  'champion',
  'evil_grin',
  'heart_eyes',
  'money_eyes',
  'boss',
  'zen',
]
export const LOSE_MOODS = [
  'crying',
  'angry',
  'deadpan',
  'shocked',
  'embarrassed',
  'dizzy',
  'soul_out',
  'clown',
  'frozen_statue',
  'rage_fire',
]

export const SPEECH = {
  en: {
    start_calm: [
      'Easy peasy. Watch this!',
      'Target locked. Zero drops wasted.',
      'Steady breath... golden arc!',
      'Time to make history!',
    ],
    start_wind: [
      'Whoa, strong gusts today!',
      'Account for the crosswind!',
      'Wind check! Aim smart.',
      'My headband is flying away!',
    ],
    start_sandstorm: [
      'Ugh, sand in my eyes!',
      'Heavy drag in this storm!',
      'Aim harder, fight the sand!',
      'I hate sand. It gets everywhere.',
    ],
    start_fog: [
      'Can barely see the bowl...',
      'Trust the math, trust the arc!',
      'Where did the toilet go?!',
      'Shooting blind? I got this.',
    ],
    start_cold: [
      'Brrr! My hands are shaking!',
      'So cold... losing pressure!',
      'Freeze warning! Steady, buddy!',
      'Is that snow in the bathroom?!',
    ],
    start_heat: [
      'Whew, it is boiling in here!',
      'Hot air lifts the stream up!',
      'Sweating bullets! Fast stamina drain!',
      'Sauna mode: extra pressure!',
    ],
    start_bank: [
      'Bank shot time! Like billiards!',
      'Use the cushion, hit the pocket!',
      'Corner pocket calling my name!',
      'Bounce it off the wall like a pro!',
    ],
    bank: ['Nice bank shot!', 'Ricochet baby!', 'Off the cushion! Clean!', 'Billiard master mode!'],
    drink: ['Ah, sweet hydration!', 'Fuel tank recharged!', 'Power restored! Let us go!', 'Gulp gulp! Pressure rising!'],
    support: ['Full trajectory locked!', 'Aim assist online! Easy money!', 'Scope activated. Watch the arc!', 'Full guide to the bowl!'],
    low_stamina: ['Oof, running out of steam!', 'Need a breather... or water!', 'Kidney power critical!', 'Release to recharge!'],
    star: ['Boom! Star secured!', 'Clean splash! Gimme more!', 'On fire! Keep it steady!', 'Nailed that trajectory!'],
    head: ['EW! Right in the face!', 'Abort! Abort! Reverse wind!', 'My eyes! Not again!', 'Who aimed at 90 degrees?!'],
    body: ['Dude, my shirt!', 'Friendly fire! Watch the angle!', 'That is NOT the toilet!', 'Aw man, soaked myself!'],
    leg: ['Watch the sneakers!', 'Not on the new shoes!', 'Oops, my foot!', 'Bad angle! Lower power!'],
    win: [
      'Pure physics perfection!',
      'Flush it! Next stage, please!',
      'Calculated. Every single drop!',
      'Sniper accuracy! What a legend!',
      'Too easy! Bring on the storm!',
      'Right down the drain! Boom!',
      'Einstein would be proud of that arc!',
      'Nothing but water. Flawless!',
    ],
    lose: [
      'Ugh, the wind stole my glory!',
      'Nooo! My poor floor!',
      'Who turned up the gravity?!',
      'I blamed the physics engine!',
      'Clean-up on aisle one...',
      'So close! Let me redo the math!',
      'Well... that was embarrassing.',
      'Wait, was the bowl moving?!',
    ],
  },
  vi: {
    start_calm: [
      'Dễ ợt. Xem tao thể hiện!',
      'Khóa mục tiêu. Không trượt giọt nào!',
      'Hít thở sâu... đường cong vàng!',
      'Đến giờ tạo lịch sử rồi!',
    ],
    start_wind: [
      'Ối, gió giật mạnh quá!',
      'Canh hướng gió cho chuẩn vào!',
      'Check gió nào! Ngắm khéo nhé.',
      'Băng đô sắp bay mất rồi!',
    ],
    start_sandstorm: [
      'Cát bay vào mắt rồi!',
      'Cản gió nặng trong bão cát!',
      'Bắn mạnh lên, chống lại cơn bão!',
      'Ghét cát ghê, đâu cũng dính.',
    ],
    start_fog: [
      'Mờ tịt không thấy bồn đâu...',
      'Tin vào vật lí, tin vào đường cong!',
      'Cái bồn biến mất rồi à?!',
      'Bắn mù à? Chuyện nhỏ!',
    ],
    start_cold: [
      'Brrr! Tay run cầm cập rồi!',
      'Lạnh quá... tụt áp lực mất!',
      'Bình tĩnh nào, giữ chắc tay!',
      'Sao trong phòng tắm có tuyết thế?!',
    ],
    start_heat: [
      'Chà, nóng như lò xông hơi!',
      'Hơi nóng đẩy tia nước bay lên!',
      'Mồ hôi đầm đìa! Tụt sức nhanh quá!',
      'Chế độ xông hơi: tăng áp lực!',
    ],
    start_bank: [
      'Đánh bida nào! Bật băng vào lỗ!',
      'Dùng điểm tựa, bẻ lái vào bồn!',
      'Lỗ góc gọi tên tao rồi!',
      'Dội tường như cơ thủ chuyên nghiệp!',
    ],
    bank: ['Cú bật băng đẹp quá!', 'Phản xạ đỉnh cao!', 'Dội đệm quá gọn!', 'Bậc thầy bida đây rồi!'],
    drink: ['À, mát lạnh hồi sức!', 'Nạp đầy bình nhiên liệu!', 'Sức mạnh trở lại! Quất thôi!', 'Ực ực! Áp lực tăng vọt!'],
    support: ['Mở full đường ngắm rồi!', 'Đã bật hỗ trợ! Quất chuẩn thôi!', 'Kính ngắm sẵn sàng!', 'Mũi tên kéo thẳng tới bồn!'],
    low_stamina: ['Ối, sắp hết hơi rồi!', 'Cần nghỉ tí... hoặc uống nước!', 'Thận báo động đỏ!', 'Nhả nút để hồi sức đi!'],
    star: ['Bùm! Ăn thêm sao!', 'Tõm quá chuẩn! Thêm đi!', 'Đang vào phom! Giữ vững nhé!', 'Chuẩn không cần chỉnh!'],
    head: ['GHÊ QUÁ! Trúng mặt rồi!', 'Dừng ngay! Gió ngược rồi!', 'Mắt tao! Lại nữa à!', 'Ai ngắm 90 độ thế kia?!'],
    body: ['Này, áo tao!', 'Bắn nhầm phe rồi! Coi lại góc!', 'Đó KHÔNG phải cái bồn!', 'Trời ơi, ướt hết người rồi!'],
    leg: ['Coi chừng đôi giày!', 'Đừng dính giày mới chứ!', 'Ối, trúng chân rồi!', 'Góc tệ quá! Giảm lực đi!'],
    win: [
      'Đỉnh cao vật lí học!',
      'Xả nước! Màn tiếp theo nào!',
      'Tính toán chuẩn từng giọt!',
      'Ngắm bắn như xạ thủ! Huyền thoại!',
      'Quá dễ! Cho bão to hơn đi!',
      'Rơi thẳng xuống lỗ! Bùm!',
      'Einstein nhìn đường cong này cũng nể!',
      'Không trượt giọt nào. Hoàn hảo!',
    ],
    lose: [
      'Gió cướp mất vinh quang của tao!',
      'Không! Cái sàn nhà tội nghiệp!',
      'Ai vặn trọng lực mạnh thế?!',
      'Tao đổ lỗi cho vật lí đấy!',
      'Cần cây lau nhà khẩn cấp...',
      'Suýt nữa! Để tao tính lại!',
      'Thôi... quê quá đi mất.',
      'Ủa, cái bồn biết chạy à?!',
    ],
  },
  es: {
    start_calm: [
      '¡Pan comido! ¡Mira esto!',
      'Objetivo fijado. Ni una gota fuera.',
      'Respira hondo... ¡arco dorado!',
      '¡Hora de hacer historia!',
    ],
    start_wind: [
      '¡Uf, qué ráfagas hoy!',
      '¡Calcula el viento lateral!',
      '¡Revisa el viento y apunta bien!',
      '¡Se vuela mi cinta!',
    ],
    start_sandstorm: [
      '¡Ay, arena en los ojos!',
      '¡Mucha resistencia en esta tormenta!',
      '¡Más potencia contra la arena!',
      'Odio la arena, entra en todas partes.',
    ],
    start_fog: [
      'Apenas veo el inodoro...',
      '¡Confía en la física y el arco!',
      '¿Dónde se fue la taza?',
      '¿Disparo a ciegas? ¡Yo puedo!',
    ],
    start_cold: [
      '¡Brrr! ¡Me tiemblan las manos!',
      '¡Qué frío... pierdo presión!',
      '¡Cuidado con el hielo! ¡Firme!',
      '¿Por qué nieva en el baño?',
    ],
    start_heat: [
      '¡Uf, qué calor hace aquí!',
      '¡El aire caliente eleva el chorro!',
      '¡Sudando! ¡Se va el aguante!',
      'Modo sauna: ¡presión extra!',
    ],
    start_bank: [
      '¡Hora de billar! ¡Tiro con banda!',
      '¡Usa la pared, entra en el hoyo!',
      '¡La esquina me está llamando!',
      '¡Rebota como un profesional!',
    ],
    bank: ['¡Qué buen rebote!', '¡Tiro maestro!', '¡Directo de la banda!', '¡Modo billar activado!'],
    drink: ['¡Ah, dulce hidratación!', '¡Tanque recargado!', '¡Poder de vuelta! ¡Vamos!', '¡Glup glup! ¡Sube la presión!'],
    support: ['¡Trayectoria completa fijada!', '¡Mira extendida activada!', '¡Guía lista hasta la taza!', '¡Apuntado láser encendido!'],
    low_stamina: ['¡Uf, me quedo sin fuerzas!', '¡Necesito agua o un respiro!', '¡Riñones al límite!', '¡Suelta para recargar!'],
    star: ['¡Bum! ¡Estrella asegurada!', '¡Chapuzón limpio!', '¡En racha! ¡Sigue así!', '¡Trayectoria perfecta!'],
    head: ['¡Puaj! ¡Directo en la cara!', '¡Aborta! ¡Viento en contra!', '¡Mis ojos! ¡Otra vez no!', '¿Quién apuntó a 90 grados?!'],
    body: ['¡Oye, mi camisa!', '¡Fuego amigo! ¡Cuida el ángulo!', '¡Eso NO es el inodoro!', '¡Me empapé entero!'],
    leg: ['¡Cuidado con las zapatillas!', '¡En los zapatos nuevos no!', '¡Uy, mi pie!', '¡Mal ángulo! ¡Baja potencia!'],
    win: [
      '¡Pura perfección física!',
      '¡Tira de la cadena! ¡Siguiente!',
      '¡Calculado gota a gota!',
      '¡Puntería de francotirador!',
      '¡Demasiado fácil! ¡Trae la tormenta!',
      '¡Directo al desagüe! ¡Bum!',
      '¡Einstein aplaudiría ese arco!',
      '¡Impecable, ni una gota perdida!',
    ],
    lose: [
      '¡El viento me robó la gloria!',
      '¡Nooo! ¡Pobre suelo!',
      '¿Quién subió la gravedad?!',
      '¡Culpa del motor de física!',
      'Se necesita fregona urgente...',
      '¡Qué cerca! ¡Recalculemos!',
      'Bueno... qué vergüenza.',
      'Espera, ¿se movía la taza?!',
    ],
  },
}

export function pickMood(won, rand = Math.random) {
  const pool = won ? WIN_MOODS : LOSE_MOODS
  return pool[Math.floor(rand() * pool.length) % pool.length]
}

export function pickSpeech(category, lang = 'en', rand = Math.random) {
  if (typeof lang === 'function') {
    rand = lang
    lang = 'en'
  }
  const dict = SPEECH[normalizeLang(lang)] || SPEECH.en
  const pool = dict[category] || dict.start_calm
  return pool[Math.floor(rand() * pool.length) % pool.length]
}
