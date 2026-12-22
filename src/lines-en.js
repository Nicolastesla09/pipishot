// English lines (British / Australian / American slang). One line per row.
const rows = (text) => text.trim().split('\n')

// In-stage remarks (plus `drink` on the drink toast and `idle` on the pause card).
export const chatter = {
  confused: rows(`
Well, this is awkward.
Hang on, where did that go?
Right. Where's it all going?
I'm baffled. The floor's thrilled.
Is this thing even calibrated?
Something's off. Might be me.
Huh. That's not how I drew it up.
Hmm. Water goes up, comes down... where?
Do toilets move? Asking for a friend.
Did the room rotate?
My maths has left the building.
Loading... aim not found.
Am I holding this wrong?
Every drop's got its own plans.
Hang on, let me squint harder.
The stream has trust issues.
I'm lost and I haven't moved.
What in the plumbing?
Interesting. Wrong, but interesting.
Somebody draw me a diagram.
Round and round, never in.
Is the toilet the other one?
`),
  accurate: rows(`
Great, great. Excellent.
That’s right.
Oh, we're cooking now!
Lovely stream, lovely rhythm.
Stay right there. Don't move a hair.
That's the sweet spot!
Money. Pure money.
Look at that flow. Art.
Don't breathe. It's perfect.
Locked in. Fully locked in.
Sound of success: tinkle tinkle.
I could do this all day.
Textbook arc, keep it coming.
Tasty! Right in the middle.
Yes yes yes yes yes.
This is the groove, baby.
Steady as a rock. A leaky rock.
Smooth operator.
Dialled in like a sniper.
Nobody touch anything!
Ooh, hear that splosh!
Bang on target.
`),
  boss: rows(`
Oh, it’s the boss. Act natural.
Morning, boss. Lovely tiles.
Shh. Boss is in. Look busy.
Don't make eye contact.
Why is my manager in the loo?
Wait for him to turn. Patience.
Act like you're washing your hands.
Great. Performance review by urinal.
He times our breaks, you know.
If he asks, I'm in a meeting.
Stealth mode: engaged.
The big cheese has arrived.
Keep it quiet, keep it sneaky.
Aim when he's not snooping.
Is this on the clock? It's on the clock.
Oh brilliant, it's him.
Smile. Nod. Hold it in.
Last week he wanted a report. Now this.
Eyes on his back, eyes on the bowl.
No sudden movements.
Corporate has entered the chat.
`),
  // What the boss asks each time he turns round.
  bossAsk: rows(`
Is the report done?
Did you reply to the client?
Can you stay late tonight?
Where are the Q3 numbers?
Got five minutes? Now?
Did you see my email? All six?
Who moved the Monday meeting?
Can this be a slide by noon?
Aren't you on a call right now?
Did you fill in your timesheet?
How's that quick little task?
Can we circle back on this?
Why is the printer crying again?
Free on Saturday? Just asking.
Did you order the team cake?
Is the budget still a budget?
Can you make the logo bigger?
What's our synergy status?
Did you mute yourself this time?
Who booked the big room?
Any blockers? Besides me?
Can you train the intern today?
Did the client like version nine?
Is that spreadsheet final final?
`),
  bossBlock: rows(`
Nothing to see here, boss.
Eyes front, please, mate.
Freeze! He's looking!
Not now, he's clocking me.
Uh, just admiring the grout, sir.
I'm on a break! A legal one!
Turn around, chief. Please.
He's staring. I'm frozen.
Can a man get some privacy?
Nothing happening. Totally normal.
Abort! Abort!
Lovely weather, isn't it, boss?
Hands where he can't judge them.
Caught in 4K, nearly.
Whistle innocently. Whistle!
This is going in my file.
Hold it... hold it... HOLD IT.
He knows. He definitely knows.
Just stretching, honest.
Please go check on Dave.
Mate, look literally anywhere else.
`),
  pest: rows(`
Ugh, flying cockroaches in here... 15 seconds to finish!
Wait for the bugs to leave before firing! Clock is ticking!
Creepy crawlies in this WC! Shoot fast while it is clear!
Spiders AND flying roaches?! Make this quick!
Bugs. Of course there are bugs.
Who invited the wildlife?
Time your shot between the flappers.
This loo needs pest control.
Buzz off. I'm on a schedule.
Six legs, zero manners.
Watch the airspace before you fire.
Insects! In MY bathroom!
Quick, before the squadron returns.
I hear buzzing. I hate buzzing.
Creepy crawly incoming. Stay sharp.
Somebody bring a rolled-up paper.
The flies have booked this room too.
Wait for a gap, then let rip.
Not a fan of audience with wings.
Five-star review: one star. Bugs.
Keep your mouth shut. Trust me.
`),
  pestBlock: rows(`
AAAH! Flying cockroach!! Not peeing till it is gone!
Ew! Flying bug! Get it away from me!
Nope, nope, nope! Roach in the room — stream on hold!
I literally freeze when bugs fly in here!
Shoo!! Leave so I can finish already!
It's in my face! Holding!
Nope. Not with that thing about.
Shoo, you flying raisin!
It looked at me. It LOOKED.
Cease fire! Bug in the airspace!
Go bother someone dry!
Ew ew ew ew ew.
I'm not brave. I'm clenching.
Is it on me? Tell me it's not on me.
Air traffic control says wait.
That roach has a pilot's licence.
It landed. No it didn't. AAH.
Buzz somewhere else, sunshine!
I'd rather burst than move.
Kindly naff off, insect.
`),
  hard: rows(`
Oi, this map looks dodgy, mate. We might be toast!
Crikey! This one looks proper hard, cobber.
Well, that's a right pickle. Stay frosty, champ!
Uh-oh. This is the bit where it all goes pear-shaped.
Buckle up, buttercup. This one bites.
This one's a nasty piece of work.
Who designed this? A villain.
Deep breath. Tricky one.
Oh, it's one of THOSE levels.
Hard mode, apparently. Cheers.
I've got a bad feeling about this wee.
Lock in, we're not mucking about.
The toilet's playing hard to get.
That's a lot of stuff in the way.
Plan it out, don't spray and pray.
Boss-level plumbing ahead.
Gulp. Looks spicy.
Sweaty palms time.
If we clear this, we're legends.
Nothing's ever easy, is it?
Mind the obstacles, champ.
This loo has trust issues.
Right. Serious face.
`),
  drunk: rows(`
Hic! Whoa, the floor is moving, mate...
I only had the one... hic... or twelve.
Steady, steady... why are there two toilets?
Righto, I'm absolutely trolleyed. Aim for me, will ya?
The room is doing cartwheels, cobber!
Shhh... the toilet's swaying.
I'm not drunk, the floor is.
Love you, toilet. Love you loads.
Just a cheeky pint, they said.
Which of you bowls is real?
I can walk the line. Which line?
Hic. Aiming with vibes only.
Bit merry. Bit wobbly.
Text my ex? No. Aim. Aim.
The tiles are doing a dance.
I'm sober-ish. Ish.
Why is left over there now?
Squinting helps. Allegedly.
One eye shut, pro technique.
Who tilted the pub?
I'm sloshed, you steer.
Hic! That was the last one. Honest.
Everything's lovely and blurry.
`),
  drunkHeavy: rows(`
I'm completely legless, mate! Hic!
Everything is spinning like a washing machine!
Who's the sheila with three heads? Oh, that's me.
I can see sounds. Hic!
Floor, please stop flirting with me.
I'm not peeing, I'm sprinklering.
Tell the room to sit still!
I've lost my legs. Seen them?
Nine toilets. I'll take the middle.
Hammered. Absolutely hammered.
Ground's coming up to say hi.
Kebab first, aim later...
I'm a lawn hose with feelings.
Which way is down, mate?
Last orders were a mistake.
I've had a lot of one drinks.
The ceiling's on the floor again.
Steer me like a shopping trolley.
I love everyone. Except gravity.
Blootered! Completely blootered!
Hic... hic... splash... hic.
`),
  dog: rows(`
Blimey, there's a dog on guard! Wait till he's gone.
Oi, good boy... please do not bite my bits!
Countdown and an angry pup. Brilliant.
Woof woof, yeah yeah, I heard ya, ya furry bouncer!
Guard dog. In the loo. Why.
Nice doggy. Stay. Please stay.
Wait till the pooch clocks off.
He's on patrol. Time it right.
Who brought the security hound?
That dog takes his job seriously.
Beware of the dog. No kidding.
No treats on me. We're doomed.
Sneak it past the snoot.
He smells fear. And other things.
Wee when the woofer's away.
Watch the door for paws.
Someone's been marking this territory.
That's a big lad with big teeth.
Quiet now, don't set him off.
Me and the dog share a hobby.
Postman training didn't prepare me.
`),
  dogBlock: rows(`
Not with him watching, mate!
He is staring right at me! Awkward!
Bark off, ya mutt! I'm busy here!
Hold it, hold it... the dog is back!
Down, boy! DOWN!
Not the ankles! Anywhere but.
He's judging my technique.
Pausing for the fluffy inspector.
Growling is very off-putting.
Sit! Stay! Leave!
He wants this lamp post for himself.
Holding. The jaws are open.
Good boy... terrifying boy.
Go fetch. Fetch literally anything.
Can't perform with a hound about.
Easy, fella. Easy.
I'll give you a sausage. Later.
Freeze. He only sees movement. Maybe.
Woof off, please and thank you.
Teeth! Too many teeth!
`),
  hurry: rows(`
Hurry up, ya numpty! Clock is ticking!
Five seconds left! Pee faster, mate!
Tick tock, tick tock, move it!
Move it, move it, move it!
No time for stage fright!
Squeeze like you mean it!
It's now or never, pal!
Chop chop! Clock's mean.
Shift it, sunshine!
Panic! But accurately!
Seconds left. Full send!
Don't think, spray!
The clock is bullying us!
Leg it! Well, pee it!
Faster! Faster than that!
Time's nearly gone, do something!
Last orders! Go go go!
Spit spot, hurry up!
Floor it! Not the floor!
Now would be lovely!
`),
  lowWater: rows(`
Running on fumes here, mate!
Tank is nearly dry... cheers, bladder.
Strewth, I am almost out of juice!
Pressure is dropping! Almost empty — need a drink!
Barely a trickle left — losing range fast!
Bladder says: low battery.
Make these last drops count.
Running dry. Ration it!
Nearly out of ammo!
The tank's coughing.
Red light on the dashboard!
Should've had that second cuppa.
Down to the dregs.
Sputter... sputter... help.
Water levels: tragic.
Not much left in the old teapot.
Gimme a drink, quick!
We're on the emergency reserve.
It's getting dribbly.
Dry season has arrived.
Every drop's precious now.
I'm basically a raisin.
`),
  leak: rows(`
Ha! A lucky trickle, that counts!
Off the rim and in! Pure luck, mate!
Cheeky bounce! I will take it!
Splash-back saves the day!
Rim and IN! Get in there!
Clipped the edge and snuck in!
Jammy! So jammy!
In off the post!
I'll pretend that was on purpose.
Lucky bounce, lucky me.
The rim's on my side today.
Splish off the lip, splosh inside.
Teetered... and dropped in!
Ugly, but it's in the pot.
Toilet gave me that one.
By the lip! Ooh, saucy.
Fluke of the century!
Edge merchant, that's me.
Kissed the rim and said hello.
The porcelain was feeling generous.
Not clean, but counted.
`),
  mop: rows(`
Sigh... who is cleaning this mess? Oh, me.
This is what happens when you miss, champ...
Scrub, scrub, scrub. Never again, I swear.
Why me? Why always me?!
Scrubbing: the unskippable cutscene.
Consequences smell like lemon.
I've got a degree. Look at me now.
Mop it like you mean it.
Nobody speak of this.
The floor and I need to talk.
Cleanup on aisle me.
My own worst janitor.
Swish, swish, shame.
Character building, they said.
Next life I'm aiming first.
Elbow grease and regret.
This is my villain origin story.
Spotless or I'm not leaving.
Who taught me to aim? Don't answer.
Sorry, floor. Truly.
`),
  tauntAim: rows(`
Bro, the toilet is THAT way.
Were you aiming, or just hoping?
My grandma aims better, and she is a ghost.
Great shot. Wrong postcode.
Is your screen upside down?
The floor was not on the list of targets.
Somewhere a toilet feels very ignored.
Did you learn this from a garden sprinkler?
Are you aiming at a different game?
The bowl sends its regards. From afar.
Bold choice. Terrible, but bold.
Did you sneeze on the slider?
Sir, this is a wall.
Aim? Never heard of her.
You're watering imaginary plants.
That's not a direction, that's a cry for help.
Close. If close meant Belgium.
The toilet has filed a missing person report.
Mate. MATE. Look at it.
Is your thumb on holiday?
I've seen better aim from a shaken fizzy drink.
Even the fly is laughing.
Are we redecorating now?
Lovely. Completely pointless, but lovely.
`),
  tauntSelf: rows(`
Did you just pee on me? Uninstall.
I am the shooter, not the target!
Wow. You found the one thing that is not a toilet.
Great, now I am the bathroom.
You had one job. It was not my shoes.
I trusted you with the slider. Big mistake.
Is this your first day with fingers?
Laundry is on you, champ.
My face is not a facility!
Right in the dignity.
Friendly fire! FRIENDLY FIRE!
I bathed this morning. Had.
Cheers. Warm and unwanted.
Are you doing this on purpose? You are.
That's my good side you're soaking!
I'd like to speak to your thumbs.
Gravity: 1. Me: soggy.
New shower just dropped.
Straight up comes straight down, genius.
I did NOT sign up for this.
This is workplace abuse.
Oi! Point it away from the talent!
My socks. Why the socks?
You're a menace and I'm moist.
`),
  quake: rows(`
Whoa, the whole house is shaking!
Earthquake! Hold your fire!
Steady on... wait for it to stop!
The floor's doing the cha-cha!
Who's stomping upstairs?!
Hold on to your plumbing!
Richter scale says: nope.
It's all gone wobbly!
Earthquake or lorry? Either way, wait.
My bladder's in a blender!
Ride it out, ride it out!
The bowl's going for a walk!
Shake, rattle and hold it!
Mind the tremors, chaps.
Even the tiles are nervous.
Hang tight till it settles!
Turbulence in the lavatory!
Stop jiggling, planet!
That rumble wasn't my stomach.
The earth moved. Not romantically.
`),
  lid: rows(`
Oi! Who shut the lid?!
The lid just closed by itself...
Lid down? Seriously?!
The lid's got attitude.
Slam! Rude.
Open up, I know you're in there.
Who's playing with the lid?
Closed for business, apparently.
That toilet just shut its mouth on me.
Wait for it to yawn open again.
Knock knock. Anyone home?
Lid's down. Manners up.
Timing, timing! Watch the lid.
Haunted hinge or just spite?
Not on the lid. Anywhere but.
Clack! Right in my face.
The porcelain has closed negotiations.
Up, down, up, down. Make your mind up.
It's doing that on purpose.
Seat's gone shy.
`),
  ghost: rows(`
Did... did that toilet just look at me?
There is an eye in the bowl. Nope.
Please tell me that is only hair...
I'm not alone in here, am I?
Excuse me, this cubicle's taken!
Is that a ghost or my reflection?
Cold breeze on the bum. Not good.
Boo to you too.
Ghosts don't flush, right?
Something whispered. It said aim left.
I'd scream but I'm mid-flow.
Haunted plumbing. Fantastic.
Rest in peace, somewhere else!
That's not the pipes moaning.
The spirit is willing. To watch me.
Do ghosts have no shame?
Nah. Didn't see it. Didn't.
If it waves, I'm leaving.
Paranormal performance anxiety.
Casper, mate, some privacy.
The bowl blinked. BLINKED.
`),
  revive: rows(`
Back from the dead, with a mop!
Second chance, mate. Do not waste it!
I'm back and I smell of pine!
Round two. Floor's clean. Don't ruin it.
Respawned!
You can't keep a damp man down.
Fresh start, fresh bladder.
Comeback arc begins now.
Mopped, mended, motivated.
Right, where were we?
This time with actual aiming.
Plot twist: I survived.
Squeaky clean and twice as keen.
Lazarus had nothing on me.
One more life. No pressure.
The sequel nobody mopped for.
Redemption time!
Dusted off. Well, wiped off.
Let's pretend the first go was a demo.
I've learned nothing. Let's go!
`),
  drink: rows(`
Ahh! Reloading the cannon.
Hydration is a weapon.
Glug glug, ammo up!
Down the hatch!
That hit the spot.
Refuelled. Ready. Sloshy.
Cheers, big ears!
Tastes like future accuracy.
Top-up time!
My bladder thanks you.
Bottoms up!
Ooh, that's the good stuff.
Power-up acquired.
Sip first, spray later.
Thirst? Destroyed.
Fill her up, garçon!
Lovely drop, that.
Staying hydrated for the craft.
Tank says yum.
Gulp. More pressure!
Science in a bottle.
`),
  idle: rows(`
Take your time. I'm only bursting.
Hello? Still got legs crossed here.
Paused. Unlike my bladder.
Having a think, are we?
I'll just... hold it, then.
Snack break? Without me?
I can see you not playing.
Whenever you're ready, champ.
Doing the wee-wee dance over here.
Planning a masterpiece, or napping?
This pause is brought to you by clenching.
No rush. Kidding. Some rush.
Are you reading the settings for fun?
Go on, resume. I believe in us.
I've counted all the tiles. Twice.
If you leave, take me with you.
Stretch your thumbs. Big shot coming.
Breathe in. Don't breathe out too hard.
Still here. Still full.
Tick tock goes my kidneys.
Pop the kettle on. Actually, don't.
`),
}

// End-of-stage quotes.
export const speech = {
  win: rows(`
Pure geometry perfection!
Flush it! Next stage, please!
Calculated. Every single drop!
Sniper accuracy! What a legend!
Too easy! Bring on the storm!
Right down the drain! Boom!
Einstein would be proud of that arc!
Nothing but water. Flawless!
Isaac Newton just tipped his apple hat!
Nikola Tesla called — he approves that curve!
Galileo dropped jaws watching that parabola!
Pythagoras himself could not angle it better!
Archimedes yelled Eureka in the next room!
Stephen Hawking just smiled from the cosmos!
NASA wants my trajectory calculator!
SpaceX should hire me for orbital landings!
Golden ratio? More like golden arc!
Olympics, add this sport immediately!
Efren Reyes just clapped for that shot!
Give me a Nobel Prize in Bathroom Science!
Not a single splash out of line. Art!
That parabola belongs in the Louvre!
My math teacher finally forgives me!
Zero luck, 100% ballistic mastery!
Straight into the porcelain pocket!
Call me Hawkeye of the restroom!
First try? Second? Who cares — I won!
Even the wind gave up trying to stop me!
Smooth like silk, deadly like a laser!
Bow down to the apex aimer!
Get in! Absolute scenes!
Sorted. Easy as you like.
Nailed it, no notes!
That is a W. A big, wet W.
Clean as a whistle, mate!
Who's the boss? This guy.
Bish, bash, bosh. Done!
Chef's kiss. Mwah!
I'm him. I'm literally him.
Ate and left no puddles.
Too good. Arrest me.
Ripper! Straight down the middle!
Call the press, I'm brilliant!
Lovely jubbly!
Main character energy!
That bowl never stood a chance.
You beauty! Flush the doubters!
Smashed it. Autographs later.
Skill issue? Not today!
Victory lap round the bathroom!
Proper job, that!
We cooked. We absolutely cooked.
`),
  lose: rows(`
Ugh, the wind stole my glory!
Nooo! My poor floor!
Who turned up the gravity?!
I blamed the floor!
Clean-up on aisle one...
So close! Let me redo the math!
Well... that was embarrassing.
Wait, was the bowl moving?!
Newton sabotaged that parabola!
Blame the Coriolis effect!
Controller drift! I swear!
Lag! Definitely server lag!
The janitor is going to hate me...
My cat walked on the slider!
Air resistance lied to me!
That was a warning shot... obviously.
I forgot to carry the one!
Sun was in my eyes! Even indoors!
Porcelain forcefield confirmed!
Why is the bowl so small all of a sudden?
Time to retire... right after one more try.
Science betrayed me today!
I aimed with my heart, not my brain.
Okay, pretend nobody saw that.
Well, that went down the pan. Just not this one.
Total shambles. Stunning.
I've had a shocker.
Big L. Extra damp.
The floor wins again.
That's gone proper pear-shaped.
Nope. Delete that from history.
I was cooked before I started.
Absolute pants, that.
Mop, meet consequences.
Let's call it a practice round.
Gutted. Soggy and gutted.
So that happened.
`),
  perfect: rows(`
Flawless. Frame it!
Not one drop wasted. Obscene.
First go, no drama. Unreal!
That was illegal levels of clean.
Perfection. I'm a bit scared of me.
Ten out of ten. Judges are crying.
Cleaner than my search history.
Surgical. Simply surgical.
One and done, baby!
Somebody clip that!
I peaked. It's all downhill now.
Laser beam. Pew!
Textbook. I wrote the textbook.
Not a splash. Not a whisper.
Immaculate vibes, immaculate aim.
That's going on my CV.
Speedrun any percent, sorted!
Silky. Buttery. Delicious.
Absolute worldie!
I didn't even look. I did look.
Museum-grade whizz.
The bowl just said thank you.
GOAT behaviour.
Pure class. Put it on a mug.
Clinical finish, that!
Too crisp. Too clean. Too me.
The toilet is applauding quietly.
Dead centre, dead serious.
Mint condition. Zero mess.
Frame-perfect, pal!
Even the tiles are impressed.
`),
  barely: rows(`
Phew! By the skin of my bladder.
Scraped it. Still counts!
That was tight. Very tight.
A win's a win, shush.
Squeaky bum time, that.
Last drop energy!
Did we pass? We passed!
Bare minimum, maximum drama.
I aged ten years just then.
By a whisker! A damp whisker.
Don't look at the tank. Don't.
Calculated. Badly. But calculated.
Ugly win. Still a win.
Heart rate: unreasonable.
Running on hopes and fumes.
Close one, close one, close one!
Passed like a last-minute essay.
The judges will allow it.
Sweating more than peeing.
Barely legal, fully cleared.
Nobody saw how close that was.
`),
  nearMiss: rows(`
SO close! I can taste it. Ew.
One more squirt would've done it!
Robbed! Absolutely robbed!
Agonisingly close. Agony.
A few drops short. A FEW.
That's painful. That's personal.
Nearly doesn't flush, sadly.
The bar was right THERE.
I could cry. Out of my eyes, even.
Off by a whisker. A tiny one.
Almost legend. Currently mop.
Unlucky! Proper unlucky.
Just shy. Story of my bladder.
So near, yet so splashy.
Who moved the finish line?
I want a recount. Count again!
Next time. It's so next time.
That hurt more than a stubbed toe.
Heartbreak in the lavatory.
You nearly had it, champ!
Close enough to sting.
`),
  streak: rows(`
On fire! Well, on water.
Can't miss, won't miss!
Streak's alive, baby!
I'm on a heater!
Another one. Keep 'em coming.
Somebody stop me. Please don't.
Back-to-back bangers!
Unbeaten and unbothered.
Winning is my whole personality.
The toilets fear my name.
This is a dynasty now.
Again?! Show-off.
Hot hand, steady bladder.
Don't jinx it. DON'T.
Combo! Cue the combo noise!
I'm in the zone. The wet zone.
Consistency, darling.
It's not luck if it keeps happening.
Undefeated in this postcode.
Rack 'em up!
One more and I ask for a statue.
`),
  bank: rows(`
Off the cushion and in. Cheeky!
Trick shot! Did you see that?!
Banked it like a pool shark!
Geometry, you gorgeous thing!
The wall gave me the assist.
Round the houses and home!
Ricochet royalty!
Indirect. Elegant. Disgusting.
Took the scenic route, still landed.
Bounce, bounce, lovely!
Snooker loopy, me!
That angle shouldn't exist.
Called it! I did not call it.
Three rails? Basically.
Sent it off the wall like a boss.
Gravity said fine, go on then.
Trick shot compilation material.
Who aims straight anymore?
Backboard! Nothing but porcelain!
Sneaky little bounce. Love it.
The long way round is the fun way.
`),
  bossBeaten: rows(`
Boss down. Well, boss none the wiser.
Right under his nose. Literally.
Stick that in your quarterly review!
He blinked, he lost.
Stealth wee: mission complete.
Promotion me, you coward!
The boss never saw a thing.
Ninja levels of sneaky!
That's for the Monday meetings.
Manager defeated. Dignity intact.
Out-sneaked the big cheese!
Take the rest of the day off, me.
He's still looking the wrong way!
Employee of the month, secretly.
Boss fight cleared! Loot, please.
Clocked in, weed, clocked out.
Surveillance: beaten.
You snooze, I whizz.
I deserve a raise for that.
No witnesses. No minutes.
Sorry boss, not sorry.
Corporate espionage, but damper.
`),
}
