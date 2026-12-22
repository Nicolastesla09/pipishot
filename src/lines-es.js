// Líneas en español (jerga natural, no traducción literal). Una frase por fila.
const rows = (text) => text.trim().split('\n')

// In-stage remarks (plus `drink` on the drink toast and `idle` on the pause card).
export const chatter = {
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
¡Tira de la cadena! ¡Siguiente!
¡Calculado gota a gota!
¡Puntería de francotirador!
¡Demasiado fácil! ¡Trae la tormenta!
¡Directo al desagüe! ¡Bum!
¡Einstein aplaudiría ese arco!
¡Impecable, ni una gota perdida!
¡Isaac Newton soltó su manzana al verlo!
¡Nikola Tesla aprobó esa curva!
¡Galileo alucinaría con esa parábola!
¡Ni Pitágoras calcularía mejor ángulo!
¡Arquímedes gritó Eureka desde al lado!
¡Stephen Hawking sonríe desde el cosmos!
¡La NASA quiere mi calculadora orbital!
¡SpaceX me ficha para aterrizajes!
¿Proporción áurea? ¡Arco dorado!
¡Agreguen este deporte a los Olímpicos!
¡Premio Nobel de Ciencia de Baño ya!
¡Esa parábola va directa al Louvre!
¡Mi profe de mates por fin está orgulloso!
¡Cero suerte, 100% pura balística!
¡Directo a la tronera de porcelana!
¡Llámame Ojo de Halcón del baño!
¿Primer intento? ¡Ganar es ganar!
¡Ni el viento pudo frenar esa curva!
¡Suave como seda, preciso como láser!
¡Efren Reyes me pide clases ahora!
¡Brutal, limpio y legendario!
¡Nadie puede con esta precisión!
¡Toma ya! ¡Qué crack soy!
¡Ole mis narices!
¡Clavada, clavadísima!
Fácil, sencillo y para toda la familia.
¡Vamos, que nos vamos!
¡De lujo, papá!
¡Qué máquina, qué fiera, qué todo!
Ni despeinarme.
¡Chupado! Bueno, meado.
¡Soy el amo y señor del baño!
¡A tope, que no decaiga!
¡Golazo por la escuadra!
Que me pongan una estatua.
¡Niquelado!
¡Así sí, así sí!
¡La rompí toda!
¡Qué nivel, Maribel!
Victoria con olor a limpio.
¡Dale, que soy imparable!
¡Flipa en colores!
¡Esto es cine, señores!
¡Boom! ¡Adentro!
`),
  lose: rows(`
¡El viento me robó la gloria!
¡Nooo! ¡Pobre suelo!
¿Quién subió la gravedad?!
¡Culpa del suelo!
Se necesita fregona urgente...
¡Qué cerca! ¡Recalculemos!
Bueno... qué vergüenza.
Espera, ¿se movía la taza?!
¡Newton saboteó esa parábola!
¡Culpa del efecto Coriolis!
¡Drift en el control! ¡Lo juro!
¡Lag! ¡Segurísimo que fue lag!
El conserje me va a odiar...
¡Mi gato pisó la barra de potencia!
¡La resistencia del aire me mintió!
Era solo un tiro de advertencia...
¡Olvidé llevarme uno en la suma!
¡Me dio el sol en los ojos adentro!
¡La taza tiene campo de fuerza!
¿Por qué la taza es tan pequeña ahora?
Me retiro... justo después de otra partida.
¡La ciencia me traicionó hoy!
Apunté con el corazón, no con el cerebro.
Fingimos que nadie vio eso, ¿vale?
Vaya cuadro, chaval.
¡La he liado parda!
Menudo desastre, tío.
Pues nada, a fregar.
Me ha salido el tiro por la culata.
¡Qué ridículo, por favor!
El suelo gana por goleada.
Ni una, oye. Ni una.
Esto no ha pasado. Borrón.
¡Fatal, fatal, fatal!
Me retiro al monte.
Hoy no era mi día. Ni mi baño.
¡Menuda pifia, colega!
`),
  perfect: rows(`
¡Perfecto! ¡Enmárcalo!
¡Ni una gotita fuera!
A la primera, como los grandes.
¡De diez! El jurado llora.
¡Canela fina!
Limpio como los chorros del oro.
¡Cirujano del váter!
¡Esto es una obra maestra!
Sin mirar. Vale, mirando un poco.
¡Qué barbaridad de precisión!
¡Impecable, señoría!
¡Me he salido! Yo, no el chorro.
¡Puntería de otro planeta!
¡Bordado, hermano!
¡Que alguien grabe esto!
Ni el grifo del bar va tan recto.
¡Leyenda viva del retrete!
¡Sublime! Lloro de emoción.
¡Al centro y sin salpicar!
He tocado techo. De lo bueno.
¡Mantequilla pura!
¡Menudo crack, menudo crack!
Matrícula de honor en meadas.
¡Ni Messi la pone así!
¡Fino, filipino!
El váter me ha dado las gracias.
Cero manchas, cero dramas.
¡Exquisito, chef!
¡Esto va directo al currículum!
¡Pim, pam, perfecto!
La taza se ha quitado el sombrero.
`),
  barely: rows(`
¡Por los pelos!
¡Uf! Casi me da algo.
Aprobado raspado, ¡pero aprobado!
¡Con la última gotita!
Un cinco pelado y a celebrar.
Ganar es ganar, calladito.
¡Ay, madre, qué justito!
Sudando más que meando.
¡In extremis, como en el cole!
Se me ha puesto el corazón a mil.
Feo, pero cuenta.
¡Salvado por la campana!
¿Pasé? ¡Pasé!
Por un pelín de nada.
No mires el depósito. No mires.
¡Qué agonía, qué final!
Pasado de chiripa.
Lo tenía controlado. Mentira.
¡Me tiemblan hasta las rodillas!
Justito, pero legal.
Que nadie revise la repetición.
`),
  nearMiss: rows(`
¡Casi, casi, casiii!
¡Por un chorrito de nada!
¡Qué rabia más grande!
Me han robado. ¡Robo a mano armada!
Si bebo un sorbo más, lo saco.
¡Tan cerca y tan mojado!
¡Uy, al palo!
Faltaban cuatro gotas. ¡CUATRO!
Eso duele más que el meñique en la mesa.
¡Pido el VAR!
Lo rocé con la punta de los dedos.
¡Nooo, que ya estaba!
Casi leyenda, ahora fregona.
¡Qué mala pata!
La próxima cae, fijo.
¡Se me fue por nada!
Estaba ahí mismito.
¡Me quiero morir un poquito!
Casi no cuenta, dice la taza.
¡Qué cruel es la vida!
¡La tenías, campeón, la tenías!
`),
  streak: rows(`
¡Estoy que me salgo!
¡Racha, rachita, rachón!
¡No hay quien me pare!
¡Otra más pal bote!
Esto ya es una dinastía.
¡En modo bestia!
No lo gafes. ¡NO!
¡Encadenando como un campeón!
Los váteres me tienen miedo.
¿Otra vez? Qué chulo.
Imbatido en todo el barrio.
¡Combo! ¡Pon la musiquita!
Ya no es suerte, es talento.
Voy lanzado, chaval.
¡Sigue, sigue, que hay hambre!
Una más y pido aumento.
¡Qué constancia, por Dios!
Mano caliente, vejiga fría.
¡Esto no lo para ni Dios... ni el viento!
Vivo en modo victoria.
¡Que pase el siguiente!
`),
  bank: rows(`
¡A tres bandas! ¡Toma!
¡Carambola de las buenas!
¡Menudo trucazo!
La pared me ha dado la asistencia.
¡Geometría, te quiero!
Por el camino largo, pero adentro.
¡Rebote y pa' dentro!
¡Billar profesional, oiga!
Ese ángulo no debería existir.
¡Lo había cantado! Mentira.
De rebote, como los buenos.
¡Efecto y todo!
La gravedad ha dicho: venga, va.
¡Tiro de fantasía!
¿Quién tira recto hoy en día?
¡Boing, boing y chof!
De carambola, pero cuenta doble en mi corazón.
¡Para el vídeo de mejores jugadas!
¡Qué arte, qué salero!
Rebotito travieso. Me encanta.
¡Pared, taza, gloria!
`),
  bossBeaten: rows(`
¡Delante de sus narices!
Ni se ha enterado, el pobre.
¡Toma reunión de los lunes!
Jefe derrotado, dignidad intacta.
Misión sigilosa cumplida.
¡Súbeme el sueldo, cobarde!
Parpadeó y perdió.
¡Empleado del mes en secreto!
Ni un testigo, ni un acta.
¡Ninja de oficina!
Me merezco la tarde libre.
¡Sigue mirando para otro lado!
Lo siento, jefe. Mentira.
¡Jefe final superado!
Fichaje, pis y a casa.
Esto no sale en el informe.
¡Burlada la vigilancia!
Te duermes, yo meo.
¡Chúpate esa, director!
Espionaje industrial, pero húmedo.
Que te lo apunte Recursos Humanos.
`),
}
