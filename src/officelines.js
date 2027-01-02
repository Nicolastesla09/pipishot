// What is said in the office places and by the snake boss, in EN, ES and ZH; one line per row.
//   gossipPlain, gossipTold (he keeps missing), gossipFlatter (he keeps hitting), gossipWait (he stands
//   there), gossipSnake (the snake has just gone), gossipReply (the stickman, now and then)
//   greetSnake, snakeAsk, snakeBye, snakeReply (the snake at the urinal and the stickman)
const rows = (text) => text.trim().split('\n')

export const OFFICE_LINES = {
  en: {
    gossipPlain: rows(`
Guess who took my yoghurt.
He booked overtime for this.
The boss says it's a team sport.
Someone ate the labelled lunch.
Third break today. I'm counting.
He's on the promotion list?
Overtime again. Unpaid, of course.
Is that my mug over there?
The boss calls us family. Again.
His report is due. Look at him.
I heard the raise is a voucher.
Who finished the milk?
He says he's "in a meeting".
That sandwich had my name on it.`),
    gossipTold: rows(`
Told you. Look at that.
I said he'd miss.
Same aim as his spreadsheets.
I called it on Monday.
That's going in the minutes.
The cleaner will hear of this.
Exactly as I predicted.
He needs a training course.
I warned him. Twice.
Not surprised. Not even a bit.
And he wants a raise.
Somebody open a ticket.
Classic him.
My money was on the floor.`),
    gossipFlatter: rows(`
Always believed in him!
What a talent. Truly.
I taught him that, you know.
Promote this man today.
Such focus. Inspiring!
My best friend, that one.
Never doubted you, mate!
He makes it look easy.
Lunch is on me, champion.
Put him in the newsletter.
I was just saying: brilliant.
A natural leader.
We should all aim like him.
Sign my card, maestro?`),
    gossipWait: rows(`
Is he waiting for approval?
Any day now.
He's buffering.
Did he fall asleep standing?
Someone send a reminder.
The meeting ended faster.
Is this billable?
He's drafting a plan first.
I've aged a whole quarter.
Waiting for the boss to look?
Tick tock.
Has he tried turning it on?
My coffee went cold.
Maybe it needs a signature.`),
    gossipSnake: rows(`
Did you hear him hiss at me?
He shed again. In the lift.
Who gave that reptile a team?
He ate my deadline. Whole.
Cold blood, warm chair.
He smells overtime with his tongue.
"We're a nest," he says.
My idea is now his idea.
He coils round every budget.
Never blinks in reviews.
He swallowed the bonus pool.
Keep your lunch off his desk.
Smiles with just the fangs.
Is it safe to talk yet?`),
    gossipReply: rows(`
I can hear you, you know.
Do you all not have work?
Yes, it was my yoghurt. Sorry.
One at a time, please.
Put it in an email.
I'm right here.
Very kind. Go away.
No autographs while busy.`),
    greetSnake: rows(`
Oh. Hello, sir. Nice... scales.
Good morning, boss. Ssso nice.
Sir! Please don't bite.
Hi boss. New tie? New skin?`),
    snakeAsk: rows(`
Isss it done yet?
I sssee you.
Ssstill here, are we?
Sssend me the report. Now.
Sssaturday, you're free, yesss?
How long isss this break?
Sssmall task. Jussst one night.
Ssshall we talk about your sssalary?
Who sssaid you could sssmile?
Isss that a company sssecond?
Passsion, where isss your passsion?
Sssame deadline. Sssooner.
Sssomeone told me thingsss.
You're like family. Ssso no pay.
Sssynergy. Do you have it?
Why isss your ssscreen off?`),
    snakeBye: rows(`
I'll be watching. Sssweetly.
Sssee you at sssix. A.M.
Sssleep isss optional.
Carry on. I never do.
Sssslither you later.
Think about your posssition.
Sssmall reminder: everything'sss due.
Asss you were. Fassster.
I ssshall remember thisss.
Keep it up. Or elssse.`),
    snakeReply: rows(`
Yesss... I mean yes, sir.
Almost done. Very almost.
Sir, you're hissing on my shoes.
Of course. Never. Sorry.
I'll do it in the next life.
Lovely fangs, sir.
My report is also coiled up.
Copy that. Please don't eat me.
Sure. Right after I blink.
Wow. So wise. So scaly.
I work best unswallowed.
Noted, Your Slipperiness.`),
  },
  es: {
    gossipPlain: rows(`
¿Quién se llevó mi yogur?
Esto lo cobra como horas extra.
El jefe dice que es en equipo.
Alguien se comió mi táper.
Tercera pausa hoy. Las cuento.
¿Ese está para ascenso?
Otra vez horas extra. Gratis, claro.
¿Esa de ahí es mi taza?
El jefe nos llama familia. Otra vez.
Debe el informe. Y míralo.
La subida es un vale, dicen.
¿Quién acabó la leche?
Dice que está "reunido".
Ese bocata tenía mi nombre.`),
    gossipTold: rows(`
Te lo dije. Mira eso.
Sabía que fallaba.
Apunta como hace sus tablas.
Lo avisé el lunes.
Eso va al acta.
Verás la de la limpieza.
Tal como predije.
Necesita un cursillo.
Se lo advertí. Dos veces.
No me sorprende nada.
Y quiere un aumento.
Que alguien abra una incidencia.
Típico de él.
Yo aposté por el suelo.`),
    gossipFlatter: rows(`
¡Siempre creí en él!
Qué talento. De verdad.
Eso se lo enseñé yo.
Ascenso para este hombre, ya.
Qué concentración. ¡Inspira!
Mi mejor amigo, ese.
¡Nunca dudé de ti!
Parece hasta fácil.
Hoy te invito, campeón.
Que salga en el boletín.
Justo decía yo: genial.
Un líder nato.
Deberíamos apuntar como él.
¿Me firmas algo, maestro?`),
    gossipWait: rows(`
¿Espera el visto bueno?
Para hoy, a ser posible.
Se ha quedado cargando.
¿Se durmió de pie?
Que le manden un recordatorio.
La reunión duró menos.
¿Esto se factura?
Primero hará un plan.
He envejecido un trimestre.
¿Espera que mire el jefe?
Tic, tac.
¿Probó a reiniciarse?
Se me enfrió el café.
Igual falta una firma.`),
    gossipSnake: rows(`
¿Oíste cómo me siseó?
Ha mudado otra vez. En el ascensor.
¿Quién le dio un equipo al reptil?
Se tragó mi plazo entero.
Sangre fría, silla caliente.
Huele las horas extra con la lengua.
"Somos un nido", dice.
Mi idea ya es su idea.
Se enrosca en cada presupuesto.
En las evaluaciones no pestañea.
Se ha zampado las primas.
No dejes comida en su mesa.
Sonríe solo con colmillos.
¿Ya se puede hablar?`),
    gossipReply: rows(`
Que os oigo, ¿eh?
¿No tenéis trabajo?
Sí, fui yo con el yogur. Perdón.
De uno en uno, por favor.
Mandadme un correo.
Que estoy aquí.
Muy amables. Fuera.
Sin autógrafos, estoy ocupado.`),
    greetSnake: rows(`
Ah. Hola, señor. Bonitas... escamas.
Buenos días, jefe. Qué ssssorpresa.
¡Señor! No muerda, por favor.
Hola, jefe. ¿Corbata nueva? ¿Piel?`),
    snakeAsk: rows(`
¿Ya essstá lisssto?
Te essstoy viendo. Sssí.
¿Ssseguimos aquí?
Envíame el informe. Ya, sssí.
El sssábado essstás libre, ¿sssí?
¿Cuánto dura essste descansssito?
Una cosssita. Sssolo una noche.
¿Hablamosss de tu sssueldo?
¿Quién te dejó sssonreír?
¿Ese sssegundo es de la empresssa?
¿Dónde essstá tu passsión?
Missmo plazo. Másss pronto.
Me han contado cosssas.
Eres de la familia. Sssin paga.
Sssinergia. ¿La tienes?
¿Por qué essstá apagada tu pantalla?`),
    snakeBye: rows(`
Te vigilaré. Con dulzzzura.
A las ssseis. De la mañana.
Dormir es opcccional. Sssí.
Sssigue. Yo nunca.
Me desslizo. Chao.
Piensssa en tu puesssto.
Recuerda: todo es para hoy. Sssí.
Sssigan. Más deprisssa.
Esssto lo recordaré.
Sssigue así. O verásss.`),
    snakeReply: rows(`
Sssí... digo, sí, señor.
Casi está. Muy casi.
Señor, me sisea en los zapatos.
Claro. Jamás. Perdón.
Lo hago en la otra vida.
Bonitos colmillos, señor.
Mi informe también está enroscado.
Recibido. No me coma.
Sí, en cuanto pestañee.
Qué sabio. Qué escamoso.
Trabajo mejor sin ser tragado.
Anotado, Su Reptilencia.`),
  },
  zh: {
    gossipPlain: rows(`
谁拿了我的酸奶？
他这个也算加班费吧。
老板说这叫团队合作。
有人偷吃了我的午饭。
第三次休息了，我数着呢。
他还在晋升名单上？
又加班，当然没钱。
那是我的杯子吧？
老板又说我们是一家人。
报告该交了，你看他。
听说加薪就是一张券。
牛奶谁喝完的？
他说他在开会。
那个三明治写了我名字。`),
    gossipTold: rows(`
我说什么来着。
我就知道他会偏。
准头跟他的表格一样。
周一我就说过了。
这得写进会议纪要。
保洁阿姨要发火了。
完全如我所料。
他该去培训一下。
我提醒过两次了。
一点都不意外。
就这还想加薪。
谁提个工单吧。
果然是他。
我押的就是地板。`),
    gossipFlatter: rows(`
我一直看好他！
人才啊，真人才。
这招是我教他的。
今天就该给他升职。
太专注了，感人！
他可是我铁哥们。
从没怀疑过你！
看着好像很容易。
冠军，午饭我请。
必须上公司周报。
我刚还说呢：厉害。
天生的领导者。
大家都要向他看齐。
大师，给签个名？`),
    gossipWait: rows(`
他在等审批吗？
今天能开始吗？
他卡住了，在缓冲。
站着睡着了？
给他发个催办吧。
开会都没这么久。
这算工时吗？
他要先写个方案。
我都老了一个季度。
在等老板看过来？
滴答，滴答。
要不重启一下他？
我的咖啡都凉了。
可能还缺个签字。`),
    gossipSnake: rows(`
听见他冲我嘶嘶没有？
他又蜕皮了，在电梯里。
谁让爬行动物带团队的？
我的工期被他整个吞了。
血是冷的，椅子是热的。
他用舌头闻谁想下班。
他说：咱们是一窝的。
我的点子成他的了。
每笔预算都被他缠住。
考核时从来不眨眼。
奖金池被他吞了。
别把午饭放他桌上。
笑起来只有毒牙。
现在能说话了吗？`),
    gossipReply: rows(`
我听得见啊。
你们都没活干吗？
酸奶是我拿的，对不起。
一个一个说。
发邮件吧。
我就在这儿呢。
谢谢夸奖，请走开。
忙着呢，不签名。`),
    greetSnake: rows(`
啊，您好。鳞片真亮。
老板早，嘶……不是，早。
老板！别咬我。
老板好，换领带了？换皮了？`),
    snakeAsk: rows(`
做完了吗嘶嘶……
我看见你了嘶……
还在这儿呢嘶？
报告发我，嘶，马上。
周六有空吧嘶？
这次休息多久了嘶？
小任务，嘶，就一个通宵。
聊聊你的工资嘶？
谁准你笑的嘶？
这一秒是公司的嘶。
你的激情呢嘶嘶？
工期不变，嘶，提前。
有人跟我说了些事嘶。
都是一家人嘶，别谈钱。
你懂协同吗嘶？
屏幕怎么黑了嘶？`),
    snakeBye: rows(`
我会盯着你的嘶。
明早六点见嘶。
睡觉可有可无嘶。
继续，嘶，我先溜了。
游走了，嘶嘶。
想想你的位置嘶。
提醒一下：全都今天交嘶。
照旧，嘶，再快点。
这事我记下了嘶。
好好干，嘶，不然……`),
    snakeReply: rows(`
是嘶……是的老板。
快好了，非常快了。
老板，您嘶到我鞋上了。
当然，绝不，对不起。
下辈子一定做完。
您的牙真好看。
我的报告也盘起来了。
收到，请别吃我。
好的，眨完眼就做。
高明，太有鳞了。
不被吞的时候我效率高。
记下了，蛇总英明。`),
  },
}
