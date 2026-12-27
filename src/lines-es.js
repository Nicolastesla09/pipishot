// Líneas en español (jerga natural, no traducción literal). Una frase por fila.
const rows = (text) => text.trim().split('\n')

// In-stage remarks (plus `drink` on the drink toast and `idle` on the pause card).
export const chatter = {
  // The stage's mood (moods.js): said now and then, between everything else.
  moodComic: rows(`
¿Eso es un pato? Es un pato.
Genial, la paloma tiene opiniones.
Hasta el rollo de papel se pasea.
Hoy hay público. Sin presión.
Qué arte tengo, madre mía.
Que alguien haga un redoble.
Sí, sí, asunto muy serio.
Nadie se ría, que desvía el chorro.
El pato me da un seis pelado.
Ese pájaro está tomando notas.
Sala graciosa. Más si fallo.
Me siento en una comedia de tele.
Circula, rollito. Ocupado.
Cuac para ti también.
Hoy meo con ritmo y sabor.
Este suelo ha visto de todo.
Deja de mirar, jefe con plumas.
El mejor descanso de la historia.
Si resbalo, lo cortáis.
Mi chorro tiene sentido del humor.
Great, great. Excelente. I'm phin.
¿Quién ha pedido la musiquita?
Payasos a un lado, taza al otro.
He venido a mear y a triunfar.
Reírse y apuntar no combina.
Alguien perdió un pato. Ahora es mío.
`),
  moodCalm: rows(`
Inspira. Espira. Chorrito.
El polvo en la luz y yo.
Qué silencio. Me mudo aquí.
Sin reuniones ni avisos. Gloria.
Despacito y con buena letra.
Desde aquí la luz queda bonita.
Hasta mi vejiga hace yoga.
Gota a gota. Precioso.
Paz y porcelana.
Nada urge. Bueno, esto.
Me oigo pensar. Qué raro.
Arco suave, alma suave.
Hoy el suelo y yo somos amigos.
Ahh. Esta es la parte buena.
Aire quieto, pulso firme.
Si preguntan, estoy meditando.
El polvo tampoco tiene prisa.
Todo borroso menos la taza.
Aquí falta una flauta.
Hombre tranquilo, baldosa limpia.
Me está entrando una siesta.
Nadie sabe que estoy aquí. Ideal.
Fluye como el agua. O como esto.
Mi good. Mi muy good.
Sin prisa, la taza espera.
`),
  moodSad: rows(`
Hasta mi chorro me abandona.
Todo lo que quiero va al desagüe.
Está lloviendo. Yo también.
Esa lámpara hace lo que puede.
Adiós, café. Duramos una hora.
Nunca nadie me aplaudió por esto.
La taza está vacía. La entiendo.
Ya echo de menos esa agua.
Una gota sola en la baldosa.
Mi puntería y mis sueños: cortos.
Parpadea, como mis ganas.
Yo antes acertaba cosas grandes.
Hasta los pétalos van a su aire.
Canción triste, vejiga floja.
Unas salpican. Otras no llegan.
El lunes vive en mis riñones.
Lloraría, pero ahorro líquido.
El depósito baja. La juventud igual.
A ella no le gustaba cómo apuntaba.
Sala sola, chorro ruidoso.
Al menos el suelo me acepta.
Todo lo que sube falla la taza.
Escribiré un poema. Malísimo.
Baldosa fría. Sueldo más frío.
Tira de la cadena y de mi ilusión.
`),
  moodOld: rows(`
Aquí no hay cisterna. Solo fe.
Que alguien invente el papel. Ya.
Mis ancestros apuntaban peor. Creo.
La historia recordará este charco.
Mil años sin wifi. Qué paz.
Un pequeño pis para el hombre.
¿Cuál era la hoja suave?
Nací muy pronto para el bidé.
La fontanería aún es una idea.
Los viejos tiempos huelen a viejo.
Tanta obra y ninguna puerta.
Seré un fósil antes de acabar.
Asiento artesanal. Fallo artesanal.
Arqueólogos, miren a otro lado.
Misma vejiga, suelo más viejo.
En esta época sería leyenda.
Siglo equivocado, taza correcta.
Querido diario: hallé un hoyo.
Sin botón ni palanca. Sin problema.
Así mean las leyendas.
Luna, grillos y chorrito.
Excaven aquí algún día. O no.
Oficio antiguo. Soy el aprendiz.
La rueda espera. Esto no.
`),
  moodHorror: rows(`
¿La sombra me ha saludado?
Susurro porque nos oye.
Esos ojos no estaban invitados.
No mires al rincón. Mea y ya.
La luz parpadeó. Yo no.
Algo crujió. No son mis rodillas.
Que sean las tuberías, por favor.
He venido solo. Creo.
Si acabo rápido, no me pilla.
Chist. Chorro en modo sigilo.
Eso sí que son horas extra.
Mi vejiga se ha cerrado sola.
¿Quién anda? ¡Ocupado! ¡OCUPADO!
La taza ha dicho mi nombre.
No mees de madrugada, me dijeron.
¿Es mi sombra? Si estoy aquí.
Calma. Apunta. Luego corre.
El desagüe canturrea. ¿Por qué?
Otro crujido y meo de lado.
Los fantasmas no salpican, ¿no?
Me niego a darme la vuelta.
Sala de miedo, vejiga valiente.
Mamá, el váter me mira.
Nuca fría, pierna caliente. Ay.
Date prisa, que hace cola.
`),
  confused: rows(`
Bueno, qué situación.
Un momento, ¿adónde fue eso?
¿Pero adónde va todo esto?
No entiendo nada de nada.
¿Esto está calibrado o qué?
Algo falla. Igual soy yo.
Así no lo había dibujado.
¿Los váteres se mueven?
¿Ha girado la habitación?
Mis cálculos se han ido de vacaciones.
Cargando puntería... no encontrada.
¿Lo estoy cogiendo al revés?
Cada gota va a su bola.
Espera, que entorno los ojos.
Estoy perdido y ni me he movido.
¿Qué leches pasa aquí?
Curioso. Mal, pero curioso.
Que alguien me haga un croquis.
Vueltas y vueltas y ni una dentro.
¿No será el otro váter?
Me he quedado a cuadros.
Esto es magia negra.
`),
  accurate: rows(`
Bien, bien. Excelente.
Así se hace.
¡Eso es, ahí, ahí!
¡Qué chorro más bonito!
No te muevas ni un pelo.
¡Punto dulce encontrado!
Música para mis oídos.
Vamos como un tiro.
No respires, que va perfecto.
Concentración máxima.
Podría estar así todo el día.
¡Rico, rico, al centro!
Sí, sí, sí, sí, sí.
¡Vaya ritmo llevamos!
Firme como una roca. Con fugas.
¡Que nadie toque nada!
¡Cómo suena ese chof!
En todo el blanco.
Fino, fino.
Así se riega un campeón.
Esto va de cine.
¡Sigue así, figura!
`),
  boss: rows(`
Es el jefe. Actúa con naturalidad.
Buenos días, jefe. Qué bonitos azulejos.
Chist. El jefe. Disimula.
No le mires a los ojos.
¿Qué hace el jefe en el baño?
Espera a que se gire. Paciencia.
Haz como que te lavas las manos.
Evaluación de desempeño en el urinario.
Nos cronometra las pausas, ¿sabes?
Si pregunta, estoy reunido.
Modo sigilo activado.
Ha llegado el mandamás.
Calladito y con disimulo.
Dispara cuando no cotillee.
¿Esto cuenta como horas? Cuenta.
Genial, justo él.
Sonríe, asiente y aguanta.
La semana pasada quería un informe. Y ahora esto.
Un ojo en él y otro en la taza.
Sin movimientos bruscos.
Recursos Humanos al habla.
`),
  // What the boss asks each time he turns round.
  bossAsk: rows(`
¿Ya está el informe?
¿Le contestaste al cliente?
¿Puedes quedarte hasta tarde?
¿Y las cifras del tercer trimestre?
¿Tienes cinco minutos? ¿Ya?
¿Viste mi correo? ¿Los seis?
¿Quién movió la reunión del lunes?
¿Me lo pasas a diapositivas hoy?
¿No estabas en una llamada?
¿Ya registraste tus horas?
¿Y esa tareíta rapidita?
¿Lo retomamos después?
¿Por qué llora la impresora?
¿Libre el sábado? Pregunto.
¿Pediste el pastel del equipo?
¿El presupuesto sigue vivo?
¿Puedes agrandar el logo?
¿Cómo vamos de sinergia?
¿Esta vez silenciaste el micro?
¿Quién reservó la sala grande?
¿Algún bloqueo? ¿Aparte de mí?
¿Entrenas hoy al becario?
¿Le gustó la versión nueve?
¿Esa hoja es la final final?
`),
  bossBlock: rows(`
Nada que ver aquí, jefe.
Mire al frente, por favor.
¡Quieto, que mira!
Ahora no, que me ficha.
Admirando las juntas, señor.
¡Es mi descanso, por ley!
Date la vuelta, anda.
Me mira fijo. Me bloqueo.
¿No hay un poco de intimidad?
Aquí no pasa nada. Nadita.
¡Abortar! ¡Abortar!
Qué buen día hace, ¿eh, jefe?
Silba con inocencia. ¡Silba!
Esto va a mi expediente.
Aguanta... aguanta... ¡AGUANTA!
Lo sabe. Fijo que lo sabe.
Solo estaba estirando.
Vaya a ver a Manolo, porfa.
Jefe, mire a cualquier otro sitio.
Pillado casi en 4K.
Manos quietas, cara de bueno.
`),
  pest: rows(`
Ugh, cucarachas voladoras... ¡15 segundos para acabar!
¡Espera a que se vayan los bichos! ¡Corre el reloj!
¡Qué asco de baño! ¡Dispara rápido cuando esté despejado!
¿Arañas y cucarachas voladoras? ¡Hazlo rápido!
Bichos. Cómo no.
¿Quién ha invitado a la fauna?
Este baño pide fumigación.
Aire, que tengo prisa.
Seis patas y cero modales.
Mira el espacio aéreo antes.
¡Insectos en MI baño!
Rápido, antes de que vuelvan.
Oigo zumbidos. Odio los zumbidos.
Vienen visitas con antenas.
Que alguien traiga un periódico.
Las moscas también reservaron.
Espera el hueco y suelta.
Público con alas, no gracias.
Reseña: una estrella. Hay bichos.
Cierra la boca. Hazme caso.
Cucaracha a la vista, ojo.
`),
  pestBlock: rows(`
¡¡AAAH!! ¡Cucaracha voladora! ¡No puedo hasta que se vaya!
¡Puaj! ¡Un bicho volando! ¡Que se aleje de mí!
¡Ni hablar! Hay bichos — chorro en pausa.
¡Me congelo cuando entran bichos aquí!
¡¡Fuera!! ¡Vete para que pueda terminar!
¡Que me viene a la cara!
Ni de broma con eso volando.
¡Fus, pasa con alas!
Me ha mirado. ¡ME HA MIRADO!
¡Alto el fuego! ¡Bicho en el aire!
¡Vete a molestar a otro!
Ay, ay, qué asco.
No soy valiente, soy de apretar.
¿Lo tengo encima? Dime que no.
Torre de control: espere.
Esa cucaracha tiene carné de piloto.
Se ha posado. No. ¡AAH!
¡Largo de aquí, bonita!
Antes reviento que moverme.
Haz el favor de pirarte.
`),
  hard: rows(`
¡Ojo, este mapa pinta feo, colega!
Madre mía, este está difícil de verdad.
Esto se pone peliagudo. ¡Concentración!
Uy... aquí es donde todo se tuerce.
Abróchate el cinturón, campeón.
Este tiene muy mala leche.
¿Quién diseñó esto? Un villano.
Respira hondo, que es chungo.
Ay, es de ESOS niveles.
Modo difícil, gracias, muy amable.
Me da mala espina.
Al lío y sin tonterías.
El váter se hace de rogar.
Cuántos trastos en medio.
Con cabeza, no a lo loco.
Fontanería nivel jefe final.
Glups. Pinta picante.
Hora de sudar las manos.
Si lo pasamos, somos leyenda.
Nunca nada es fácil, ¿eh?
Ojo con los obstáculos.
Este baño tiene truco.
Vale. Cara seria.
`),
  drunk: rows(`
¡Hip! Uy, el suelo se mueve, tío...
Solo me tomé una... hip... o doce.
¿Por qué hay dos váteres?
Estoy como una cuba, apunta tú por mí.
¡La sala da volteretas!
Chisss... el váter se mece.
No voy borracho, va el suelo.
Te quiero, váter. Mucho.
"Solo una caña", dijeron.
¿Cuál de las dos tazas es la buena?
Puedo andar en línea recta. ¿Cuál línea?
Hip. Apunto a sentimiento.
Un pelín contento.
¿Le escribo a mi ex? No. Apunta.
Los azulejos bailan sevillanas.
Estoy sobrio-ish.
¿Desde cuándo la izquierda está ahí?
Con un ojo cerrado, técnica pro.
¿Quién ha inclinado el bar?
Voy piripi, conduce tú.
Hip. Era la última. Palabra.
Todo precioso y borroso.
Llevo un puntito simpático.
`),
  drunkHeavy: rows(`
¡Estoy para el arrastre, hip!
¡Todo gira como una lavadora!
¿Quién es ese con tres cabezas? ¡Ah, soy yo!
Veo los sonidos, hip.
Suelo, deja de acercarte.
No meo, riego por aspersión.
¡Que se esté quieta la habitación!
He perdido las piernas. ¿Las has visto?
Nueve váteres. Voy al del medio.
Llevo una mona de campeonato.
Qué cogorza, madre mía.
Primero un kebab, luego apunto...
Soy una manguera con sentimientos.
¿Para dónde es abajo?
La última ronda fue un error.
Me he bebido muchas "una más".
El techo está en el suelo.
Llévame como un carrito del súper.
Quiero a todos. Menos a la gravedad.
¡Ciego perdido estoy!
Hip... hip... chof... hip.
Menudo pedal llevo encima.
`),
  dog: rows(`
¡Hay un perro de guardia! Espera a que se vaya.
Buen chico... no me muerdas, por favor.
Cuenta atrás y un perro enfadado. Genial.
¡Sí, sí, ya te oí, portero peludo!
Un perro guardián en el baño. ¿Por qué?
Perrito bonito. Quieto ahí.
Espera a que acabe su turno.
Está de ronda. Calcula bien.
¿Quién contrató al chucho?
Ese perro se toma en serio el curro.
Cuidado con el perro. Y va en serio.
No llevo chuches. Estamos perdidos.
Hay que colarse delante del hocico.
Huele el miedo. Y más cosas.
Mea cuando el guau no esté.
Vigila la puerta, que asoma.
Alguien ya marcó este territorio.
Menudos colmillos gasta el chaval.
Bajito, no lo alteres.
El perro y yo compartimos afición.
La mili no me preparó para esto.
`),
  dogBlock: rows(`
¡Con él mirando no puedo!
¡Me está mirando fijamente! Qué corte.
¡Largo, chucho! ¡Estoy ocupado!
Aguanta... ¡el perro volvió!
¡Sit! ¡SIT!
¡Los tobillos no!
Está juzgando mi técnica.
Pausa por inspector peludo.
Ese gruñido corta el rollo.
¡Quieto! ¡Fuera! ¡Vete!
Quiere esta farola para él.
Aguanto. Tiene la boca abierta.
Buen chico... chico aterrador.
Busca, busca. Busca lo que sea.
Con el chucho ahí no me sale.
Tranqui, colega, tranqui.
Te doy una salchicha. Luego.
No te muevas, igual no te ve.
Guau tú también. Adiós.
¡Demasiados dientes!
`),
  hurry: rows(`
¡Date prisa, merluzo! ¡Corre el reloj!
¡Cinco segundos! ¡Más rápido!
Tic tac, tic tac, ¡muévete!
¡Venga, venga, venga!
¡No es momento de vergüenza!
¡Aprieta con ganas!
¡Ahora o nunca!
¡Espabila, que vuela el tiempo!
¡Dale caña!
¡Pánico, pero con puntería!
Quedan segundos. ¡A saco!
¡No pienses, dispara!
¡El reloj nos hace bullying!
¡Corre! Bueno, mea.
¡Más rápido, alma de cántaro!
¡Que se acaba, haz algo!
¡Última ronda, ya!
¡Rapidito, rapidito!
¡Pisa a fondo!
¡Para ayer lo quiero!
`),
  lowWater: rows(`
Voy con el depósito en reserva.
Casi sin agua... gracias, vejiga.
¡Estoy a punto de quedarme sin chorro!
¡Cae la presión! Necesito beber agua.
Apenas queda un hilito... pierde alcance.
Vejiga: batería baja.
Que cunda lo que queda.
Me estoy secando. ¡Raciona!
¡Casi sin munición!
El depósito está tosiendo.
¡Luz roja en el salpicadero!
Me faltó el segundo café.
Quedan los posos.
Chof... chof... socorro.
Nivel de agua: trágico.
Queda poco en el botijo.
¡Dame algo de beber, corre!
Tirando de la reserva.
Esto ya es goteo.
Ha llegado la sequía.
Cada gota vale oro.
Soy prácticamente una pasa.
`),
  leak: rows(`
¡Ja! Un chorrito con suerte, ¡cuenta!
¡Rebotó en el borde y entró!
¡Rebote descarado! Lo acepto.
¡Las salpicaduras me salvan!
¡Del borde pa' dentro!
¡Rozó y se coló!
¡Qué potra, qué potra!
¡Palo y gol!
Haré como que era a propósito.
Rebotito de la suerte.
El borde hoy está de mi parte.
Titubeó... ¡y cayó!
Feo, pero está en el bote.
Esta me la regala el váter.
¡Por el labio! Uy, qué pícaro.
¡La chiripa del siglo!
El rey del bordillo.
Besó el borde y dijo hola.
La porcelana está generosa.
Sucio, pero contado.
¡Entró llorando, pero entró!
`),
  mop: rows(`
Suspiro... ¿quién limpia este desastre? Yo.
Esto pasa cuando fallas, campeón...
Fregar, fregar, fregar. Nunca más.
¿Por qué siempre yo?
Fregar: la escena que no se puede saltar.
Las consecuencias huelen a limón.
Tengo estudios. Mírame ahora.
Friega como si no hubiera mañana.
De esto no se habla.
El suelo y yo tenemos que hablar.
Soy mi peor conserje.
Fris, fras, vergüenza.
Forja el carácter, decían.
En la próxima vida apunto antes.
Codos y arrepentimiento.
Así nacen los villanos.
Reluciente o no me voy.
¿Quién me enseñó a apuntar? No contestes.
Perdón, suelo. De verdad.
Mi madre estaría orgullosa. De la fregona.
`),
  tauntAim: rows(`
Tío, el váter está para ALLÁ.
¿Apuntabas o solo tenías fe?
Mi abuela apunta mejor, y es un fantasma.
Buen tiro. Código postal equivocado.
¿Tienes la pantalla al revés?
El suelo no estaba en la lista de objetivos.
Hay un váter por ahí sintiéndose ignorado.
¿Aprendiste con un aspersor?
¿Apuntas a otro juego?
La taza te saluda. Desde muy lejos.
Valiente. Fatal, pero valiente.
¿Has estornudado sobre el mando?
Caballero, eso es una pared.
¿Puntería? No la conozco.
Estás regando plantas imaginarias.
Eso no es un ángulo, es pedir auxilio.
Cerquísima. Si cerca fuera Cuenca.
El váter ha puesto una denuncia por desaparición.
Tío. TÍO. Míralo.
¿Tienes el pulgar de vacaciones?
Una gaseosa agitada apunta mejor.
Hasta la mosca se ríe.
¿Estamos pintando el baño?
Precioso. Inútil, pero precioso.
`),
  tauntSelf: rows(`
¿Me acabas de mear? Desinstala.
¡Soy el tirador, no la diana!
Has encontrado lo único que no es un váter.
Genial, ahora el baño soy yo.
Tenías una tarea. No eran mis zapatos.
Te confié el control. Gran error.
¿Es tu primer día con dedos?
La colada la pagas tú, campeón.
¡Mi cara no es un servicio!
En toda la dignidad.
¡Fuego amigo! ¡FUEGO AMIGO!
Me había duchado. Había.
Gracias. Calentito e innecesario.
¿Lo haces adrede? Lo haces adrede.
¡Que me mojas el perfil bueno!
Quiero hablar con tus pulgares.
Gravedad 1, yo empapado.
Estreno ducha nueva.
Lo que sube, baja, genio.
Yo para esto no firmé.
Esto es maltrato laboral.
¡Eh! ¡Apunta lejos del artista!
¡Los calcetines no!
Eres un peligro y yo una sopa.
`),
  quake: rows(`
¡Uy, tiembla toda la casa!
¡Terremoto! ¡Alto el fuego!
Quieto... ¡espera a que pare!
¡El suelo baila la conga!
¿Quién zapatea arriba?
¡Agarra las cañerías!
Escala Richter: ni hablar.
¡Todo se menea!
¿Terremoto o camión? Espera igual.
¡Tengo la vejiga en la batidora!
¡Aguanta el meneo!
¡La taza se va de paseo!
¡Vaya tembleque!
Ojito con las sacudidas.
Hasta los azulejos tiemblan.
¡Quieto hasta que pare!
¡Turbulencias en el retrete!
¡Deja de moverte, planeta!
Ese rugido no era mi tripa.
Se movió la tierra. Sin romance.
`),
  lid: rows(`
¡Oye! ¿Quién cerró la tapa?
La tapa se cerró sola...
¿Tapa abajo? ¿En serio?
La tapa va de chula.
¡Pum! Qué maleducada.
Abre, que sé que estás ahí.
¿Quién juega con la tapa?
Cerrado por descanso, parece.
El váter me ha cerrado la boca.
Espera a que bostece otra vez.
Toc, toc. ¿Hay alguien?
Tapa bajada, modales arriba.
¡Ritmo, ritmo! Vigila la tapa.
¿Bisagra embrujada o mala idea?
En la tapa no. Donde sea menos ahí.
¡Clac! En toda la cara.
La porcelana rompe las negociaciones.
Sube, baja, sube... decídete.
Lo hace a propósito.
Se ha puesto tímida la taza.
`),
  ghost: rows(`
¿Ese váter... me acaba de mirar?
Hay un ojo en la taza. No y no.
Dime que solo es pelo...
No estoy solo aquí, ¿verdad?
¡Ocupado! ¡Este retrete está ocupado!
¿Fantasma o mi reflejo?
Corriente fría en el culete. Mal asunto.
Bu tú también.
Los fantasmas no tiran de la cadena, ¿no?
Algo susurró. Dijo: a la izquierda.
Gritaría, pero estoy a medias.
Fontanería encantada. Estupendo.
¡Descansa en paz, pero en otro lado!
Eso que gime no son las tuberías.
¿No tienen vergüenza los espíritus?
No. No lo he visto. No.
Si saluda, me piro.
Miedo escénico paranormal.
Casper, un poquito de intimidad.
La taza ha parpadeado. PARPADEADO.
Santa porcelana, qué susto.
`),
  revive: rows(`
¡Vuelvo de entre los muertos... con fregona!
Segunda oportunidad. ¡No la desperdicies!
¡He vuelto y huelo a pino!
Segunda ronda. Suelo limpio. No lo estropees.
¡Reaparecido!
A un hombre mojado no lo tumbas.
Vida nueva, vejiga nueva.
Empieza la remontada.
Fregado, remendado y motivado.
A ver, ¿por dónde íbamos?
Esta vez apuntando de verdad.
Giro de guion: sobreviví.
Limpio y con más ganas.
Resucito mejor que nadie.
Una vida más. Sin presión.
La secuela que nadie fregó.
¡Hora de la redención!
La primera era la demo.
No he aprendido nada. ¡Vamos!
Fénix del retrete, a su servicio.
`),
  drink: rows(`
¡Ahh! Recargando el cañón.
La hidratación es un arma.
Glu, glu, ¡munición!
¡Pa' dentro!
Me ha sentado de lujo.
Repostado y chapoteando.
¡Salud, campeón!
Sabe a puntería futura.
¡Relleno, por favor!
Mi vejiga te lo agradece.
¡Hasta el fondo!
Uy, qué cosa más rica.
Potenciador conseguido.
Primero sorbo, luego chorro.
Sed, aniquilada.
¡Llénalo, jefe!
Buen trago, sí señor.
Me hidrato por el arte.
El depósito dice ñam.
Glup. ¡Más presión!
Ciencia embotellada.
`),
  idle: rows(`
Sin prisa. Solo reviento.
¿Hola? Sigo con las piernas cruzadas.
En pausa. Mi vejiga no.
¿Pensando, eh?
Pues nada... aguanto.
¿Merendando sin mí?
Te veo no jugar.
Cuando quieras, figura.
Bailando el baile del pis.
¿Planeas la obra maestra o la siesta?
Pausa patrocinada por apretar.
Sin agobios. Bueno, algunos.
¿Lees los ajustes por gusto?
Venga, dale a seguir. Creo en nosotros.
Ya conté los azulejos. Dos veces.
Si te vas, llévame.
Estira los pulgares, viene tirazo.
Respira hondo. No tan hondo.
Aquí sigo. Lleno.
Mis riñones hacen tic tac.
Pon café. Mejor no.
`),
}

// End-of-stage quotes.
export const speech = {
  win: rows(`
¡Pura perfección geométrica!
¡Calculado gota a gota!
¡Directo al desagüe! ¡Bum!
¡Einstein aplaudiría ese arco!
¡Isaac Newton soltó su manzana al verlo!
¡Nikola Tesla aprobó esa curva!
¡Galileo alucinaría con esa parábola!
¡Ni Pitágoras calcularía mejor ángulo!
¡Arquímedes gritó Eureka desde al lado!
¿Proporción áurea? ¡Arco dorado!
¡Premio Nobel de Ciencia de Baño ya!
¡Esa parábola va directa al Louvre!
¡Mi profe de mates por fin está orgulloso!
¡Llámame Ojo de Halcón del baño!
Que me pongan una estatua.
¡Ni el viento pudo frenar esa curva!
Fácil, sencillo y para toda la familia.
¡Ole mis narices!
¡Newton tuvo que rendirse ante mi parábola!
¡Galileo me apunta con su telescopio!
¡Arquímedes salió de la bañera para verlo!
¡Da Vinci ya está dibujando mi postura!
¡Llamó Tesla: quiere mi corriente!
¡Bernoulli enmarcó mi caudal!
¡Euclides reescribe el capítulo uno: yo!
¡César llegó, vio y tomó apuntes!
¡Napoleón sacó la mano del chaleco y aplaudió!
¡Mozart oyó el chorro y lo apuntó!
¿La Quinta de Beethoven? ¡Esta es mi primera!
¡Miguel Ángel me quiere para el techo!
¡Darwin me declara el más apto!
¡Cervantes pide pluma para contarlo!
¡Velázquez quiere pintar este chorro!
¡Don Quijote creyó ver un gigante meando!
¡Sancho dice que ni en la ínsula!
¡Guillermo Tell, guarda la manzana!
¡Van Gogh pintaría ese arco de amarillo!
¡Kepler dice que mi órbita es perfecta!
¡Pascal ya siente la presión!
¡Zeus lanza los rayos peor que yo!
¡Houdini quiere saber cómo lo hice!
Edison probó 10.000 veces. ¡Y yo, una!
¡Cleopatra me ha pedido el número!
`),
  lose: rows(`
¡El viento me robó la gloria!
¡Nooo! ¡Pobre suelo!
¿Quién subió la gravedad?!
Espera, ¿se movía la taza?!
¡Newton saboteó esa parábola!
¡Culpa del efecto Coriolis!
¡Mi gato pisó la barra de potencia!
Me retiro... justo después de otra partida.
Apunté con el corazón, no con el cerebro.
Pues nada, a fregar.
Me ha salido el tiro por la culata.
El suelo gana por goleada.
Esto no ha pasado. Borrón.
¡La he liado parda!
¡Newton movió el suelo! ¡Lo he visto!
¡Galileo me dio un codazo!
¡Bernoulli mintió con la presión!
Ni Arquímedes saca esto a flote.
Da Vinci dice que es arte abstracto.
Napoleón tuvo Waterloo. Yo, los pies mojados.
Edison falló 10.000 veces. ¡Voy adelantado!
Colón falló por un continente. Yo, por nada.
La Torre de Pisa también se tuerce.
Van Gogh vendió un cuadro. Yo mojé un azulejo.
¡Schubert también dejó lo suyo a medias!
¡Pitágoras nunca me avisó de esto!
¡La ley de Murphy la escribieron por mí!
Shakespeare lo llamaría tragedia en cinco actos.
Sun Tzu nunca peleó contra un váter.
¡Euclides, tus ángulos están rotos!
Descartes: fallé, luego existo.
Aníbal cruzó los Alpes. Yo no cruzo el borde.
¡Picasso apuntaba así a propósito!
Freud dice que no es culpa mía.
Aparta, Sísifo, que empujo yo.
¡Houdini hizo desaparecer mi puntería!
Aquiles tenía el talón. Yo, la muñeca.
No eran gigantes, Sancho. Era el suelo.
¡Dalí firmaría este charco!
`),
  perfect: rows(`
¡Ni una gotita fuera!
¡De diez! El jurado llora.
¡Cirujano del váter!
Sin mirar. Vale, mirando un poco.
Matrícula de honor en meadas.
El váter me ha dado las gracias.
¡Esto va directo al currículum!
La taza se ha quitado el sombrero.
¡Que alguien grabe esto!
He tocado techo. Del bueno.
¡Newton se jubila: ya está todo hecho!
¡Da Vinci suelta el pincel!
Miguel Ángel tardó cuatro años. ¡Yo, nada!
Euclides llora en ángulos rectos.
¡La Mona Lisa por fin se ríe a carcajadas!
¡Reynolds llora: laminar hasta el final!
¡Arquímedes vuelve a salir en cueros!
¡Guillermo Tell vende la ballesta!
¡Mozart no cambiaría ni una nota!
¡Vermeer quiere esa luz y ese arco!
¡Kepler tira sus elipses a la basura!
Ni un Stradivarius suena tan afinado.
¡Cervantes no lo habría escrito mejor!
¡Velázquez deja las Meninas para mirarme!
¡Gauss suma las gotas: ciento de cien!
¡Sherlock no halla ni una mancha!
¡Hokusai quiere pintar mi ola!
¡Ni Aquiles me encuentra un punto débil!
¡Goya me quiere de pintor de cámara!
¡Don Quijote me arma caballero!
¡Pitágoras me compone una canción!
`),
  barely: rows(`
¡Por los pelos!
Aprobado raspado, ¡pero aprobado!
Ganar es ganar, calladito.
Sudando más que meando.
No mires el depósito. No mires.
Lo tenía controlado. Mentira.
Justito, pero legal.
Darwin dice que vale: ¡he sobrevivido!
¡Wellington lo tuvo más fácil en Waterloo!
¡Newton miró a otro lado y aproveché!
César cruzó un río. Yo, el borde. ¡Justito!
Napoleón se retira. Yo seguí meando.
¡Ni Houdini apura tanto!
Pirro me entiende. Pirro me entiende.
¡Phileas Fogg llegó con más margen!
¡El Apolo 13 aterrizó más sobrado!
¡Colón llegó con menos!
Ulises tardó diez años. ¡Yo, por los pelos!
¡Hasta Sísifo llegó arriba esta vez!
¡Aníbal llegó con menos elefantes!
¡El Cid ganó más holgado muerto!
Nelson hizo la vista gorda. ¡Gracias!
¡Sancho, apunta que hemos ganado!
`),
  nearMiss: rows(`
¡Casi, casi, casiii!
¡Por un chorrito de nada!
¡Pido el VAR!
Faltaban cuatro gotas. ¡CUATRO!
Eso duele más que el meñique en la mesa.
Casi leyenda, ahora fregona.
Casi no cuenta, dice la taza.
Zenón tenía razón: ¡siempre a la mitad!
¡El telescopio de Galileo dice que entró!
Arquímedes se quedó a un dedo del Eureka.
Schubert, guárdame sitio. ¡Inacabado!
¡Newton sopló! ¡Noté la brisa!
¡Colón habría llamado India a eso!
¡Ícaro también estuvo así de cerca!
Aquiles, ¿qué tal el talón? Igual.
Hamlet: ser o casi ser.
Tántalo dice: ¿ves lo que se siente?
¡Sísifo me da la bienvenida al club!
¡Los dedos de Miguel Ángel tampoco se tocan!
¡Atalanta perdió por una manzana!
Don Quijote también casi lo logra.
¡Gatsby tampoco llegó a la luz verde!
`),
  streak: rows(`
¡Estoy que me salgo!
¡No hay quien me pare!
No lo gafes. ¡NO!
Los váteres me tienen miedo.
¿Otra vez? Qué chulo.
Mano caliente, vejiga fría.
¡Primera ley de Newton: no hay quien me frene!
Alejandro lloró: ¡no quedan váteres!
Mozart hizo un bis. ¡Yo llevo cinco!
¡César quiere sus laureles! ¡Ni hablar!
¡Las pirámides se hicieron por menos!
¡Kepler pone el reloj en hora conmigo!
¡Darwin dice que sigo evolucionando!
Beethoven paró en la novena. ¡Aficionado!
Hércules hizo doce. ¡Yo voy calentando!
¡Ni Lope escribía tan seguido como gano!
¡El cometa Halley quiere mi agenda!
¡Cervantes ya prepara la segunda parte!
¡El rey Arturo me quiere en su mesa!
¡Marco Polo no tuvo tal racha!
¡El Cid me presta a Babieca!
`),
  bank: rows(`
La pared me ha dado la asistencia.
Por el camino largo, pero adentro.
Ese ángulo no debería existir.
¡Lo había cantado! Mentira.
¿Quién tira recto hoy en día?
¡Rebote y pa' dentro!
¡Euclides se puso de pie ante esa pared!
¡Descartes no tiene ejes para eso!
¡Magallanes habría tomado esa ruta!
Arquímedes quiso palanca. ¡Yo, pared!
Newton: acción y reacción. Yo: ¡gracias!
¡A Pitágoras se le olvidó este triángulo!
Colón también fue por otro lado. ¡Genio!
¡Galileo lo vio rebotar y juró en italiano!
¡Escher no sabría dibujar ese tiro!
Robin Hood nunca usó pared. ¡Novato!
¡Houdini también salió por el camino largo!
¡Ulises tampoco volvió en línea recta!
¡Don Quijote cargaría contra esa pared!
¡La tercera ley de Newton hizo el resto!
¡Da Vinci ya dibujó ese rebote, creo!
`),
  bossBeaten: rows(`
¡Delante de sus narices!
Ni se ha enterado, el pobre.
Misión sigilosa cumplida.
¡Súbeme el sueldo, cobarde!
Ni un testigo, ni un acta.
¡Sigue mirando para otro lado!
¡Sun Tzu lo llama lección magistral!
¡Maquiavelo me pide un autógrafo!
¡A Houdini lo pillaban más que a mí!
¡Espartaco, hermano, lo logramos!
¡César también debió cubrirse la espalda!
¡Sherlock Holmes no halló pruebas!
¡Napoleón nunca se coló así!
¿La sonrisa de la Mona Lisa? ¡Lo vio todo!
¡El caballo de Troya era más ruidoso!
Ulises diría que no fue nadie.
¡El Lazarillo me pide consejo!
Argos tenía cien ojos. El jefe, ni dos.
¡La Esfinge no adivina qué ha pasado!
¡Alí Babá nunca fue tan sigiloso!
¡Robin Hood ya tiene sucesor en la oficina!
`),
}

// Visit stages: questions, the stickman's answers, goodbyes and Mr. Idead (an idead is an idea that goes
// straight into the ground; the word is his own and is not translated).
export const visit = {
  visitBossAsk: rows(`
¿Tienes un minuto? Uno rapidito.
¿Ya terminaste el informe?
¿Por qué nunca enciendes la cámara?
¿Me oyes bien desde ahí?
¿Te pillo bien? Genial.
¿Cómo va el chorro... el proyecto?
¿Contamos esto como horas extra?
¿Has visto mi grapadora?
¿Libras este finde? ¿Del todo?
¿Quién se comió mi yogur?
¿Has probado a trabajar de pie?
¿Ya vas por el tercer café?
¿Me imprimes esto?
¿Leíste mi correo de medianoche?
¿Dónde te ves hoy mismo?
¿Te sabes mi clave del wifi?
¿El cliente sigue enfadado?
¿Cubres recepción a la hora de comer?
¿Qué tal tu madre? ¿Sigue horneando?
¿Estarán pronto las diapositivas?
¿Te apuntas al comité de simulacros?
¿Aprobaste tus propias vacaciones?
¿Qué rima con sinergia trimestral?
¿Se me ve jefe con este pantalón?
¿Quién recalienta pescado arriba?
¿Trabajas tú en Navidad?
¿Siempre tienes la mesa tan limpia?
Una cosita: ¿tú qué haces aquí?
¿Me pediste cita en el dentista?
¿Has probado a teclear más rápido?
¿Seguimos llamándolo metodología ágil?
¿Me prestas veinte hasta cobrar?
¿Recuerdas que el viernes cumplo años?
¿Está libre la sala de juntas?
¿Te ha dicho algo la impresora?
¿Por qué hay patos en contabilidad?
¿Juegas al golf? Deberías.
¿Tu proyecto sobrevive sin dinero?
¿Soy yo o es lunes otra vez?
¿Cuánto llevas ahí de pie?
¿Piensas terminar algo pronto?
¿Regaste la planta de la oficina?
`),
  visitColleagueAsk: rows(`
¿Te enteraste del loro de Carmen?
¿Vienes a tomar algo el jueves?
¿Me prestas luego el cargador?
¿Viste el gorro del becario?
¿La cafetera ha muerto otra vez?
¿Firmaste la tarjeta de cumpleaños?
¿Quieres que te cuente mis alergias?
¿Era tuyo ese táper?
¿Conoces un buen fontanero?
¿Corres en la carrera solidaria?
¿Viste el partido anoche?
¿Me guardas un secretito?
¿Quién aparcó en mi sitio?
¿Hace frío o soy yo?
¿Me cambias el turno del viernes?
¿Me compras papeletas de la rifa?
¿No viste raro al jefe?
¿Cómo se escribía "exhausto"?
¿Tu silla también chirría?
¿Has probado la sopa de hoy?
¿Tengo cara de cansado? Sé sincero.
¿Das de comer a mi pez?
¿Qué signo eres, por curiosidad?
¿Te llegó mi vídeo del gato?
¿Estás usando tu grapadora?
¿Compartimos coche la semana que viene?
¿Algún buen documental sobre musgo?
¿Te has cortado el pelo?
¿Sabías que las nutrias duermen abrazadas?
¿Quién recoge para la despedida de Paco?
¿Te enseño mis fotos de vacaciones?
¿Puedo ensayar mi discurso contigo?
¿Crees que el ascensor está embrujado?
¿Las galletas cuentan como desayuno?
¿Qué tal la dieta, campeón?
¿Puedo quejarme del Excel un momento?
¿Te apuntas a mi equipo de fútbol?
¿Es miércoles? Sabe a miércoles.
¿Cogiste la última bolsita de té?
¿Qué pusiste en la pregunta cuatro?
¿Estás bien? Te veo muy concentrado.
¿Una pregunta, ya que no haces nada?
`),
  visitReply: rows(`
Ya ya.
Eso es verdad de ti.
Great great.
Excelente, excelentísimo yo.
Yes, I'm phin.
Mi good.
¿Cómo estoy yo?
Ya ya, that's right.
Mi muy excelente, great great.
¿Cómo amanecí hoy, jefe?
Yo estar muy phin, ya ya.
De nada, gracias a mí.
Yo también me echo de menos.
Sí sí, tú eres yo también.
Estoy de acuerdo conmigo, contigo.
Perdón por tu bienvenida.
Ya ya, yo te hago.
Encantado de conocerme.
Cuánto tiempo sin yo.
Excelente, soy muy tú.
No problema, tu problema.
Yo ocupado. Tú también yo ocupado.
Correcto, muy incorrecto.
Great great, ¿qué dije mí?
Estoy bien, ¿y yo?
Que tengas un buen yo.
Ya ya, igualmente a mí.
Mi terminar informe ayer mañana.
Yes, I'm phin. Phin phin.
No te preocupes, sé yo.
Tú decir, mi olvidar. Excelente.
Yo pienso que tú piensas.
Buena pregunta para ti, ya ya.
Luego me llamo de vuelta.
Mi good, mi muy good good.
Feliz cumpleaños a mí, jefe.
Qué guapo estás, digo, yo.
Sí, no, great great.
Excelente idea mía, tuya.
Ya ya, mi entender nada excelente.
Cuídome mucho, tú también.
Eso es, soy tu fan de mí.
El gusto es tuyo mío.
Mi good, ¿qué tal soy?
`),
  visitBye: rows(`
Bueno, te dejo a lo tuyo.
Venga, mucha suerte ahí.
En fin. Un placer.
Nos vemos en la cafetera.
No olvides lavártelas.
Sin prisa. Bueno, algo sí.
Nos vemos en la reunión.
Sigue así. Vas genial.
Te dejo que sigas.
Gracias. Cuidado con el charco.
Chao. Apunta alto, máquina.
Vale, a seguir.
Hasta luego. Déjalo limpito.
Adiós. Esto no ha pasado.
`),
  ideadAsk: rows(`
¡Nueva fase, nueva idead!
¿Le buscas trabajo a mi primo?
¿Tu familia trabaja en ABC Corp?
Agendemos una reunión sobre este pis.
¿Y si el urinario tuviera panel?
Meemos por sprints, no a chorro.
¿Y reuniones con más reuniones?
Cobremos por la cola. ¿Opiniones?
Un urinario, pero en espacio abierto.
¿ABC Corp patrocina tu puntería?
Préstame tu finde. Por sinergia.
Vacaciones ilimitadas, solo de noche.
Gamifiquemos el secamanos.
Cambiemos sillas por motivación. ¡Ahorro!
¿Formas gratis a mi sobrino?
Una app que recuerda recordar.
¿Se lo vendes al jefe de papá?
Rebauticemos el lunes: prejueves.
Mesas de pie para sentarse.
¿Y si pivotamos a sopas?
¿Me escribes mi autoevaluación?
Tarjeta de fidelidad para el baño.
Pregunta si ABC Corp me ficha.
¡Una clave para toda la empresa!
Reunión diaria. Cada hora. Siempre.
Vendamos el eco de aquí.
¿Mi perro puede ser tu becario?
Blockchain, pero es una libreta.
Subcontratemos la hora de comer.
Reuniones a oscuras. Ahorran luz.
¿ABC Corp compraría este azulejo?
Un KPI para cada gota.
Tu sueldo, pero en visibilidad.
¿Arreglas la impresora de mi tía?
Puestos calientes: las sillas queman.
Test A/B con el papel higiénico.
La fregona, empleada del mes.
Viernes informal, formalmente, los martes.
¿Tu tío querrá invertir en mí?
Diapositivas sobre diapositivas. Muy meta.
Un pódcast grabado aquí mismo.
Cobremos alquiler por las sillas.
Cambiemos el ascensor por convivencias.
¿Cuidas de nuestros objetivos trimestrales?
Una IA que coma por ti.
Mi hermano necesita referencias. Las tuyas.
Volvamos en círculo al círculo.
`),
  ideadFamily: rows(`
¡He traído a la familia a mear!
¡Saludad todos a mi familia!
¡Día familiar! Todos tienen ganas.
Mis parientes. Vienen reventando.
Convivencia de equipo, con mi familia.
¡A mi familia le encanta esto!
`),
  ideadReply: rows(`
Descansa en paz, idead.
Esa idead nació bajo tierra.
Ya ya, idead a dormir.
Great great, muy muerta.
Excelente. Yo cavo hoyo.
Eso es, idead no es.
Yes, I'm phin. Idead no phin.
Lo siento tu idead perdida.
Idead decir adiós a mí.
Buena idead, mala buena.
Ya ya, mi ya olvidar.
Mi good. Idead no good.
Eres genio, digo, yo.
Yo llorar great great.
Excelente. Nunca hacer, ya ya.
Flor para idead, gracias mí.
`),
  ideadBye: rows(`
¡Volveré con más ideads!
Guarda eso. Tengo peores.
¡A la pizarra! ¡Hora de ideads!
No me robes las ideads, ¿eh?
Escríbeme. Traigo doce más.
Gran sesión. Muy ideadora.
Piénsalo. Para siempre, si puedes.
`),
  greetBoss: rows(`
¡Buenos días, jefe!
Hola jefe, ¿cómo estoy yo?
Hola jefe, yes, I'm phin.
¡Jefe! Ya ya, great great.
¡Buenas noches de día, jefe!
¡Eh jefe, mi good!
Jefe, bienvenido a mí.
¡Jefe, excelente verme!
`),
  greetIdead: rows(`
¡Eh, Mr. Idead!
Hola Mr. Idead, ¿cómo estoy?
¡Mr. Idead! Ya ya, excelente.
Buenas, Mr. Idead. ¡Mi good!
¡Líder Mr. Idead! ¡Great great!
Ey Mr. Idead, I'm phin.
`),
  greetColleague: rows(`
Hola, colega...
Ey colega, ¿cómo estoy yo?
¡Colega! Cuánto tiempo sin yo.
Qué tal colega, mi good.
Hola colega, ya ya.
Ah, mi colega. Great great...
Colega, yes, I'm phin.
Hola colega, encantado de conocerme.
`),
  greetCaretaker: rows(`
¡Hola, conserje!
Conserje, ¿cómo estoy yo?
Hola conserje, mi good, ya ya.
¡Buen día conserje, great great!
¡Conserje! Tú limpiarme excelente.
Ya ya, buenas, conserje.
`),
  greetIt: rows(`
Hola informático, ¿cómo estoy yo?
`),
  itSet: rows(`
Bloquea la IA.|Bloquea Skynet.|Bloquea todo.|Bloquéame.
Bloquea el wifi.|Bloquea el váter.|Bloquea la cisterna.|Bloquea al jefe.
Bloquea el correo.|Bloquea la impresora.|Bloquea el lunes.|Bloquea las reuniones.
Bloquea el bluetooth.|Bloquea el café.|Bloquea la comida.|Bloquea las sillas.
Bloquea el USB.|Bloquea los gatos.|Bloquea los memes.|Bloquea la alegría.
Bloquea a Carmen.|Responder a todos.|Bloquea las fuentes.|Bloquea el sol.
Bloquea las claves.|Bloquea tu clave.|Bloquea clave nueva.|Bloquea clave vieja.
Bloquea el ticket.|Bloquea los tickets.|Ticket del ticket.|Bloquéate tú.
Bloquea la nube.|Las nubes también.|Bloquea la lluvia.|Bloquea el finde.
Bloquea el jabón.|Bloquea el secamanos.|Bloquea la puerta.|Bloquea la salida.
`),
  greetDevs: rows(`
Hola equipo, ¿cómo estoy oliendo?
Equipo, ¿yo huelo excelente?
¡Equipo! Ya ya, yo huele great.
Buenos días, equipo. ¿Qué tal mi nariz?
Hola equipo, ¿mi huele good?
¡Ey equipo, estoy oliendo phin!
`),
  devsAsk: rows(`
Esta tarea es difícil.
Esta tarea es muy difícil.
Pues... la tarea es difícil.
Tarea difícil. Muy difícil.
Este ticket es demasiado difícil.
¿La tarea? Sigue difícil.
La miramos. Es difícil.
Esta tarea no es fácil.
La verdad, esto es difícil.
La tarea empeoró esta noche.
Una tarea. Tan difícil.
Difícil. La tarea. Lo es.
`),
  devsMeet: rows(`
Siguiente diapositiva.
¿Todos ven su pantalla?
Estás en silencio.
Lo vemos fuera de la reunión.
¿Puedes ampliar?
Eso me lo apunto.
¿Algún bloqueo? ¿Aparte de él?
¿Se está grabando?
Luego volvemos a eso.
¿Compartes otra vez?
Perdón, tú. No, tú.
Dos minutos y hacemos la daily.
En mi máquina funciona.
¿Eso entra en el alcance?
¿Estimamos este chorro?
¿Quién toma notas? Yo no.
`),
  devsReply: rows(`
Reunión cerrada, ya ya.
Yo pide ticket de aire.
Great great, ducha también es tarea.
Puse mi nariz en silencio.
Excellent sprint. Corran lejos, por favor.
Sí, estoy phin. Respiro poquito.
Ustedes huelen muy desplegados.
Siguiente diapositiva: jabón.
`),
  greetFlat: rows(`
Buenos días, líder. Colega. Ya ya.
Hola dos jefes, ¿cómo estoy?
Hola líder y eco del líder.
Great great, hoy hay dúo.
¡Líder! ¡Colega! Excellent verme.
Ya ya, llegó el coro.
`),
  flatLeader: rows(`
Qué amable eres, genio.
No, TÚ eres el visionario.
Tus correos me dan escalofríos.
¡Qué corbata! Muy valiente.
Se te nota la sinergia, crack.
Qué bien tecleaste eso.
Precioso cómo asentías en la reunión.
Mi adulador favorito. De verdad.
`),
  flatColleague: rows(`
Jefe, hasta su estornudo inspira.
Sus diapositivas me hicieron llorar.
¡Qué liderazgo! ¡Hasta en el urinario!
Apunta usted como un director.
¿Sus chistes? Oro puro, señor.
Estoy de acuerdo antes de oírle.
Usted huele a ascenso.
Brillante. Lo que fuera. Brillante.
`),
  plotAsk: rows(`
¿Los de abajo están estresados?
¿El equipo de abajo está estresado?
¿Nuestros peones andan estresados?
La gente de abajo, ¿estrés o no?
¿Alguien ahí abajo tiene estrés?
`),
  plotNo: rows(`
No.
No, para nada.
Qué va. Muy tranquilos.
En absoluto, señor.
No. Hasta sonrieron.
`),
  plotYes: rows(`
Sí.
Sí, mucho.
Sí. Alguien lloró dos veces.
Lamentablemente, sí, señor.
Sí. Lloró hasta la planta.
`),
  plotOT: rows(`
¡Genial, horas extra sin pagar!
Precioso. ¡Horas gratis para todos!
Perfecto. Fin de semana sin paga.
¡Excelente! Sumen tres horas gratis.
Maravilloso. Extras pagadas con gracias.
`),
  plotCalm: rows(`
Ya, ya. Diles que somos familia.
Cálmalos. La familia no cobra horas.
Consuélalos. Di "familia" dos veces.
Palmadita en la cabeza. Di familia.
Manda un abrazo. Somos familia.
`),
  flatReply: rows(`
Yo no oye nada. Ya ya.
¿Familia? Yo quiere nómina.
Great great, mentira muy calentita.
Mi oreja está en huelga.
Excellent plan. Para ustedes.
Sí, estoy phin. Extras no.
Charla de pájaros, muy cara.
Yo me reenvía esto a mí.
Oreja sin paga, todo sin paga.
That's right. Mal, pero right.
`),
  sleeperAsk: rows(`
Zzz... oye... ¿cómo estoy?
Buenos días... espera, ¿cómo estoy?
¿Eh? Ah... ¿cómo estoy hoy?
Medio dormido... ¿cómo estoy?
Zzz... dime, ¿cómo estoy?
Oye... ¿cómo estoy? ¿La entrega?
Espera... ¿cómo estoy? Zzz...
Qué sueño... bueno, ¿cómo estoy?
Zzz... ¿la entrega es hoy?
¿Está hoy, o todavía no?
Soñé que llegabas tarde.
No duermo. Vigilo la fecha límite.
Cinco minutitos más... ¿ya acabaste?
Solo descanso los ojos. ¿La entrega?
¿Era para ayer? ¿O para hoy?
Despiértame cuando acabes. ¿Hoy?
`),
  kindAsk: rows(`
Tómate tu tiempo. Yo te cubro.
¿Necesitas algo? Yo lo arreglo.
Les dije: para ti, nada extra.
Lo estás haciendo genial. En serio.
Todos fallamos. Este lo asumo yo.
Sin prisas. Moví la fecha, despacito.
Vi tu trabajo. Una maravilla.
Hoy sales a tu hora, ¿vale?
¿Ese cliente? Déjamelo a mí.
Tú importas más que el informe.
Creo en ti. Del todo.
Hoy la comida la pago yo.
`),
  kindBye: rows(`
Orgulloso de ti. Hasta luego.
Estoy de tu lado. Siempre.
Venga, tú puedes con esto.
Mi puerta está abierta. ¡Chao!
Si me necesitas, silba.
Cuídate mucho, ¿eh?
`),
  kindReply: rows(`
¡Gracias, jefe! Me siento un gigante.
¡Gracias, jefe! Ahora mira esto.
Eres el mejor. Mira mi puntería.
Jefe, hoy lleno cualquier taza.
Estoy llorando. Solo por los ojos.
¡Gracias! Mi vejiga también cree.
Mire y presuma de mí, jefe.
Ahora soy una roca. ¡Gracias!
¿Con su apoyo? Pan comido.
¡El mejor jefe del mundo! ¡Gracias!
`),
  elderAsk: rows(`
Si algo cuesta, pregúntame, ¿vale?
¿Atascado? Búscame. Cuando quieras.
Ese fallo lo cometí en el 98.
Tranquilo. Aquí estoy yo.
¿Quieres mis apuntes? Todos tuyos.
No hay preguntas tontas. Formularios, sí.
Suelta el aire primero. Nunca falla.
Luego lo repasamos juntos.
Aprendes rápido. Más que yo.
¿Ese bug? Lo conozco. Ganaremos.
¿Semana dura? Pásame la mitad.
Un truco: pies firmes, mente tranquila.
`),
  elderBye: rows(`
Que te vaya bien, chaval.
Ya sabes dónde está mi mesa.
Con calma. Nos vemos.
¿Un té luego? Invito yo.
Sigue así. Vas bien.
Llámame cuando sea. De verdad.
`),
  elderReply: rows(`
¡Gracias, hermano mayor!
¡Hermano, me salvas la vida!
Sabias palabras. Mira, hermano mayor.
¡Te dejaré en buen lugar, hermano!
Enséñame siempre, hermano mayor.
¡Gracias! Tengo el doble de pulso.
El hermano sabe. El hermano ayuda.
¿Ese era el secreto? ¡Gracias!
Apuntado, hermano. Allá voy.
De mayor quiero ser como tú.
`),
  ideasAsk: rows(`
¿Y si los urinarios fueran de suscripción?
Una app que te recuerda parpadear.
Bolsitas de té impermeables. Piénsalo.
Metamos la reunión dentro de otra.
Linterna solar. Solo funciona al mediodía.
Despertadores mudos. Paz total.
Una silla para estar de pie.
Martillos de cristal, para obras suaves.
Paraguas con agujeros. Sentirás la lluvia.
Trituradora que te lo vuelve a imprimir.
Cubitos ya derretidos. Ahorran tiempo.
Una escalera que solo baja.
Solo calcetines izquierdos. Mitad de gasto.
Cucharas con agujerito de tenedor.
Agua light. Ahora con menos agua.
Un espejo que muestra ayer. Retro.
Diana hinchable. Un mercado enorme.
Cargamos la batería con ella misma.
`),
  ideasBye: rows(`
Patente en trámite. Ni una palabra.
Te mando noventa diapositivas.
Consúltalo con la almohada. Yo no.
Tengo muchas más. Por desgracia.
Los inversores llorarán. ¡Adiós!
Vuelvo a mi servilleta. ¡Chao!
`),
  ideasReply: rows(`
Claro. Apúntalo en la papelera.
Vaya. Eso es una frase.
Lo pensaré. Nunca.
Atrevido. Muy atrevido. No.
¿Se lo has contado a alguien? No.
La ciencia tendrá que perdérselo.
Anotado. Y discretamente desanotado.
Increíble. De verdad, nada creíble.
Mi pis tiene mejores ideas.
Genial. Ahora deja que me concentre.
`),
  curlyAsk: rows(`
Yeah yeah, that's right. ¡Recuérdalo!
That's right, that's right. ¡Que conste!
Yeah yeah. Informe a las cinco. ¡Recuérdalo!
Yeah yeah, hoy sales tarde. ¡Recuérdalo!
That's right, reunión a las nueve. ¡Ojo!
Yeah yeah, contesta los correos. ¡Recuérdalo!
That's right, mando yo. ¡Recuérdalo!
Yeah yeah, ¿ya está? ¡Recuérdalo!
That's right, no hay presupuesto. ¡Recuérdalo!
Yeah yeah, mira tu email. ¡Recuérdalo!
That's right, sin excusas. ¡Recuérdalo!
Yeah yeah yeah, that's right. ¡Recuerda!
Yeah yeah, sonríe en llamadas. ¡Recuérdalo!
That's right, calidad primero. ¡Recuérdalo!
`),
  curlyBye: rows(`
Yeah yeah, me voy. ¡Recuérdalo!
That's right, adiós. ¡Recuérdalo!
Yeah yeah, sigue. ¡Que no se olvide!
That's right, nos vemos. ¡No olvides!
Yeah yeah, that's right. Hasta luego.
Yeah yeah, chao. ¡Recuérdalo todo!
`),
  greetSleeper: rows(`
Buenos días, jefe. ¿Está despierto?
Hola, jefe... felices sueños, ya ya.
Shh... mi jefe dormir bien.
Hola jefe, ¿cómo ronco yo?
¡Jefe! Great great siesta.
`),
  greetKind: rows(`
¡Hola, jefe bueno!
¡Jefe amable! Ya ya, mí feliz.
Hola jefe, me pones phin.
¡Buen jefe! Great great!
Buenos días, jefazo. ¿Cómo estoy yo?
`),
  greetElder: rows(`
¡Hola, hermano mayor!
¡Hermanazo! Ya ya, excelente.
Buenos días, hermano. ¡Mi good!
Eh hermano, ¿cómo voy yo?
¡Gran hermano mayor! Great great!
`),
  greetIdeas: rows(`
Ay no. Hola, señor ideas.
Hola, ideas andantes, ya ya...
¡Señor ideas! Great great... great.
Hola, ¿ideas nuevas? Por favor, no.
Eh, fábrica de ideas. Mí ocupado.
`),
}
