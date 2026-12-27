// English lines (British / Australian / American slang). One line per row.
const rows = (text) => text.trim().split('\n')

// In-stage remarks (plus `drink` on the drink toast and `idle` on the pause card).
export const chatter = {
  // The stage's mood (moods.js): said now and then, between everything else.
  moodComic: rows(`
Is that a duck? That's a duck.
Great, the pigeon has opinions.
Even the toilet roll is on the move.
Audience today. No pressure.
I'm fabulous and so is my aim.
Somebody cue the drum roll.
Ya ya, very serious business.
Nobody laugh. It affects the arc.
The duck rates this a solid six.
That bird is taking notes.
Funny room. Funnier if I miss.
I feel like the star of a sitcom.
Roll on by, mate. Occupied.
Quack to you too.
Today I pee with jazz hands.
This floor has seen comedy.
Stop staring, feathery manager.
Best. Break. Ever.
If I slip, edit it out.
My stream has comic timing.
Great great. Excellent. I'm phin.
Who ordered the bouncy music?
Clowns to the left, bowl to the right.
I came to wee and to entertain.
Laughing and aiming don't mix.
Somebody lost a duck. Finders keepers.
`),
  moodCalm: rows(`
Breathe in. Breathe out. Tinkle.
Just me and the dust in the light.
Quiet. I could live here.
No meetings. No pings. Bliss.
Slow is smooth. Smooth goes in.
The light's nice from this side.
Even my bladder feels mindful.
One drop at a time. Lovely.
Peace and porcelain.
Nothing urgent. Except this.
I hear my own thoughts. Odd.
Gentle arc, gentle soul.
Today the floor and I are friends.
Ahh. This is the good part.
Still air, steady hands.
If anyone asks, I'm meditating.
The dust isn't in a hurry either.
Soft focus. Hard focus. Bowl.
Could use a little flute music.
Calm man, clean tiles.
My heart rate says nap time.
Nobody knows I'm here. Perfect.
Flow like water. Well, like this.
Mi good. Mi very good.
No rush, the toilet's patient.
`),
  moodSad: rows(`
Even my stream is leaving me.
Everything I love goes down a drain.
It's raining. Me too.
That lamp is trying its best. Same.
Goodbye, coffee. We had one hour.
Nobody has ever cheered me for this.
The bowl is empty. I relate.
I miss the water already.
One drop, alone, on the tiles.
My aim and my dreams: both short.
Flickering, like my motivation.
I used to hit things. Big things.
Even the petals go where they like.
Sad song, weak bladder.
Some splash. Some never arrive.
Monday lives in my kidneys.
I'd cry, but I'm saving fluids.
The tank drains. So does youth.
She never liked how I aimed.
Lonely room. Loud tinkle.
At least the floor accepts me.
What goes up must miss the bowl.
I'll write a poem about this. Badly.
Cold tiles. Colder salary.
Flush me along with my hopes.
`),
  moodOld: rows(`
No flush here. Just gravity and hope.
Somebody invent paper. Quickly.
My ancestors aimed worse. Probably.
History will remember this puddle.
No wifi for a thousand years. Bliss.
One small wee for man.
Which leaf was the soft one again?
Born too early for a bidet.
Plumbing: still just an idea.
The good old days smell old.
They built all this and no door.
I'll be a fossil before this ends.
Handmade seat. Handmade miss.
Archaeologists, please look away.
Same bladder, older floor.
In this age I'd be a legend.
Wrong century. Right bowl.
Dear diary: found a hole.
No handle, no button, no problem.
This is how legends go.
Moonlight, crickets, tinkle.
Dig here one day. Or don't.
Ancient craft. I'm the apprentice.
The wheel can wait. This can't.
`),
  moodHorror: rows(`
Did the shadow just wave?
I'm whispering. It can hear.
Those eyes are not on the guest list.
Don't look at the corner. Just pee.
The light blinked. I didn't.
Something creaked. Not my knees.
Please let that be the pipes.
I came alone. I think.
If I finish fast, it can't get me.
Shh. Quiet stream. Stealth mode.
That is the longest OT I've seen.
My bladder has stopped on its own.
Who's there? Occupied! OCCUPIED.
The bowl whispered my name.
Never pee after midnight, they said.
Is that my shadow? I'm over here.
Stay calm. Aim true. Run after.
The drain is humming. Why.
One more creak and I go sideways.
Ghosts don't splash. Right?
I refuse to turn around.
Scary room. Braver bladder.
Mum, the toilet is looking at me.
Cold neck. Warm leg. Oh no.
Hurry up, before it queues.
`),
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
Calculated. Every single drop!
Right down the drain! Boom!
Einstein would be proud of that arc!
Nothing but water. Flawless!
Isaac Newton just tipped his apple hat!
Nikola Tesla called — he approves that curve!
Galileo dropped jaws watching that parabola!
Pythagoras himself could not angle it better!
Archimedes yelled Eureka in the next room!
Golden ratio? More like golden arc!
Olympics, add this sport immediately!
Give me a Nobel Prize in Bathroom Science!
Not a single splash out of line. Art!
That parabola belongs in the Louvre!
My math teacher finally forgives me!
Call me Hawkeye of the restroom!
Even the wind gave up trying to stop me!
Victory lap round the bathroom!
Newton had to bow to this parabola!
Newton dropped his apple to applaud!
Gravity works for me now. Sorry, Newton.
Galileo just pointed his telescope at me!
Archimedes left his bath to watch that!
Da Vinci is sketching my form right now!
Tesla called. He wants my current!
Bernoulli framed my flow rate!
Pythagoras is jealous of that angle!
Euclid is rewriting chapter one, about me!
Caesar came, saw, and took notes!
Napoleon took his hand out to clap!
Mozart heard that splash and wrote it down!
Beethoven's Fifth? This was my first!
Michelangelo wants me for the ceiling!
Darwin just called me the fittest!
Marie Curie says I'm the one glowing!
Shakespeare has no words. Me neither!
Sun Tzu is adding a chapter on me!
Cleopatra asked for my number!
Thomas Crapper would shed a proud tear!
Magellan went round. I went straight in!
Robin Hood split arrows. I split droplets!
William Tell can keep his apple!
Van Gogh would paint that arc in gold!
Kepler says my orbit is perfect!
Pascal feels the pressure now!
Even Zeus throws his bolts worse than this!
Houdini wants to know how I did that!
Edison needed 10,000 tries. Look at me!
`),
  lose: rows(`
Ugh, the wind stole my glory!
Nooo! My poor floor!
Who turned up the gravity?!
Clean-up on aisle one...
Wait, was the bowl moving?!
Newton sabotaged that parabola!
Blame the Coriolis effect!
My cat walked on the slider!
Porcelain forcefield confirmed!
Time to retire... right after one more try.
I aimed with my heart, not my brain.
The floor wins again.
Mop, meet consequences.
Let's call it a practice round.
Well, that went down the pan. Just not this one.
Newton moved the floor. I saw him!
Newton owes me a refund on gravity!
Galileo jogged my elbow!
Bernoulli lied about the pressure!
Even Archimedes couldn't float this one!
Da Vinci calls it abstract. I'll take it!
Napoleon had Waterloo. I have wet shoes.
Edison failed 10,000 times. I'm ahead of schedule!
Columbus missed by a continent. I'm fine!
The Tower of Pisa leans too. Nobody sues it!
Van Gogh sold one painting. I hit one tile.
Schubert left his unfinished too!
Pythagoras never warned me about this!
Murphy wrote that law about me!
Shakespeare would call this a tragedy. In five acts.
Beethoven would write that in a minor key...
Caesar was betrayed too. By a friend, not a bladder.
Sun Tzu never fought a toilet!
Schrodinger says I hit it and missed it!
Euclid, buddy, your angles are broken!
Descartes: I missed, therefore I am.
Hannibal crossed the Alps. I can't cross the rim.
Picasso aimed like that on purpose!
Freud says it's not my fault!
Sisyphus, move over. I'll push.
Houdini made my aim disappear!
Achilles had a heel. I have a wrist.
`),
  perfect: rows(`
Not one drop wasted. Obscene.
Ten out of ten. Judges are crying.
Cleaner than my search history.
I peaked. It's all downhill now.
Textbook. I wrote the textbook.
That's going on my CV.
I didn't even look. I did look.
The bowl just said thank you.
The toilet is applauding quietly.
Even the tiles are impressed.
Gauss added it up: one hundred percent!
Sherlock searched the floor. Nothing!
Hokusai wants to paint my wave!
Galileo wants a second look. And a third!
Newton can't find one stray drop!
Euler calls that beautiful. So do I!
The Sistine ceiling drips more than I do!
Marie Curie calls that a pure element!
Swan Lake had less grace than that!
Olympic gold. No splash on entry!
Even Achilles can't find a weak spot!
Pythagoras would write a song about that!
Newton retires. His work is done here!
Da Vinci puts down his brush. No notes!
Michelangelo took four years. I took one go!
Euclid cried. In perfect right angles.
Mona Lisa finally laughed out loud!
Reynolds wept: laminar to the last drop!
Archimedes ran out naked again!
William Tell just sold his crossbow!
Mozart would not change a single note!
Vermeer wants that light, that arc!
Kepler threw away his ellipses!
Stradivari can't tune anything that fine!
`),
  barely: rows(`
Phew! By the skin of my bladder.
A win's a win, shush.
Don't look at the tank. Don't.
Calculated. Badly. But calculated.
Sweating more than peeing.
Running on hopes and fumes.
The judges will allow it.
Nobody saw how close that was.
Columbus landed on less!
Odysseus took ten years. I just made it!
Even Sisyphus got there this once!
Hannibal arrived with fewer elephants!
Newton rounds that up. Generously!
Cinderella cut it less fine than that!
Icarus flew closer. I got away with it!
Nelson turned a blind eye. Thank you!
Darwin says it counts: I survived!
Wellington had it easier at Waterloo!
Newton looked away. I took my chance!
Caesar crossed a river. I crossed the rim. Just!
Napoleon would have retreated. I leaked on!
Houdini never cut it that close!
Pyrrhus gets me. Pyrrhus gets me.
Phileas Fogg had more time to spare!
Apollo 13 landed with more to spare!
`),
  nearMiss: rows(`
I could cry. Out of my eyes, even.
Nearly doesn't flush, sadly.
A few drops short. A FEW.
Who moved the finish line?
That hurt more than a stubbed toe.
Heartbreak in the lavatory.
Almost legend. Currently mop.
Tantalus says: now you know the feeling!
Newton's apple landed closer than that!
Sisyphus says: welcome to the club!
Pyrrhus nearly had a good day too!
Michelangelo's fingers never touched either!
Atalanta lost by an apple. Me, by a drop!
Gatsby reached for the green light too!
Zeno was right: halfway, always halfway!
Galileo's telescope says it went in!
Archimedes was one toe from Eureka too!
Schubert, save me a seat. Unfinished!
Newton blew on it. I felt a breeze!
Columbus would have called that India!
Icarus was this close as well!
Achilles, how's the heel? Same.
Hamlet: to be, or nearly to be!
`),
  streak: rows(`
Can't miss, won't miss!
Winning is my whole personality.
The toilets fear my name.
It's not luck if it keeps happening.
Don't jinx it. DON'T.
Again?! Show-off.
Hercules did twelve. I'm just warming up!
Marco Polo never had a run like this!
Bach wrote fewer fugues than I've won!
Galileo's pendulum is less steady than me!
Halley's comet wants my schedule!
Shakespeare is already writing the sequel!
Sisyphus asks how I stay up here!
King Arthur wants me at the Round Table!
Newton's first law: I can't be stopped!
Alexander wept. No toilets left to conquer!
Mozart had an encore. I've got five!
Caesar wants his laurels back. Nope!
The pharaohs built pyramids for less!
Kepler can set his clock by me!
Darwin says I'm still evolving!
Beethoven stopped at nine. Amateur!
`),
  bank: rows(`
The wall gave me the assist.
Trick shot! Did you see that?!
Called it! I did not call it.
That angle shouldn't exist.
Who aims straight anymore?
The long way round is the fun way.
Newton's third law did the last bit!
Pythagoras calls that the long side!
Robin Hood never used a wall. Rookie!
Da Vinci drew that angle first. Probably!
Houdini took the long way out, too!
Odysseus also went the long way home!
Euclid stood up and saluted that wall!
Descartes has no coordinates for that!
Magellan would take that route!
Archimedes needed a lever. I needed a wall!
Newton says equal and opposite. I say thanks!
Pythagoras forgot this triangle!
Columbus went the wrong way too. Genius!
Galileo saw it bounce and swore in Italian!
Escher could not draw that shot!
`),
  bossBeaten: rows(`
Right under his nose. Literally.
The boss never saw a thing.
Stealth wee: mission complete.
I deserve a raise for that.
No witnesses. No minutes.
He's still looking the wrong way!
Odysseus says: nobody did it. Nice!
Robin Hood, meet your office heir!
Ali Baba never whispered this quietly!
Argus had a hundred eyes. The boss has two!
Caesar's guards were about as useful!
The Sphinx can't riddle out what happened!
Sun Tzu calls that a masterclass!
Machiavelli wants my autograph!
Houdini got caught more often than me!
Spartacus, brother, we did it!
Caesar should have watched his back too!
Sherlock Holmes found no evidence!
Napoleon never sneaked past anyone!
Mona Lisa's smile? She saw everything!
The Trojan Horse was less sneaky!
`),
}

// Visit stages: questions, the stickman's answers, goodbyes and Mr. Idead (an idead is an idea that goes
// straight into the ground; the word is his own and is not translated).
export const visit = {
  visitBossAsk: rows(`
Got a minute? Just a quick one.
Did you finish that report yet?
Why is your camera always off?
Can you hear me from there?
Is this a good time? Great.
How's the stream, I mean, project?
Shall we count this as overtime?
Have you seen my stapler anywhere?
Are you free this weekend? Entirely?
Who ate my yoghurt on Tuesday?
Ever thought about working standing up?
Is that your third coffee today?
Can you print this for me?
Did you read my midnight email?
Where do you see yourself today?
Do you know my wifi password?
Is the client still annoyed?
Could you cover reception at lunch?
How's your mum? Still making cakes?
Will the slides be ready soon?
Fancy joining the fire drill committee?
Did you approve your own leave?
What rhymes with quarterly synergy?
Do these trousers look managerial?
Who keeps reheating fish upstairs?
Can you do Christmas this year?
Is your desk always that tidy?
Quick one: what do you do?
Did you book my dentist thing?
Have you tried typing any faster?
Are we still calling it agile?
Can I borrow twenty till payday?
Remember my birthday is on Friday?
Is the meeting room free now?
Did the printer say anything to you?
Why are there ducks in accounts?
Do you golf? You should golf.
Can your project survive without money?
Is it me, or Mondays again?
How long have you been stood there?
Any plans to finish anything soon?
Did you water the office plant?
`),
  visitColleagueAsk: rows(`
Did you hear about Karen's parrot?
Coming for drinks on Thursday?
Can I borrow your charger later?
Have you seen the new intern's hat?
Is the coffee machine dead again?
Did you sign the birthday card?
Want to hear about my allergies?
Was that your lunch in there?
Do you know any good plumbers?
Are you doing the charity run?
Did you watch the match last night?
Can you keep a tiny secret?
Who parked in my spot today?
Is it cold in here, or me?
Can you swap shifts on Friday?
Want to buy some raffle tickets?
Did the boss seem odd to you?
How do you spell "necessary" again?
Is your chair squeaky too?
Have you tried the soup today?
Do I look tired? Be honest.
Could you feed my goldfish Sunday?
What's your star sign, out of interest?
Did you get my cat video?
Are you using your stapler now?
Can we carpool from next week?
Seen any good documentaries about moss?
Is that a new haircut?
Did you know otters hold hands?
Who's collecting for Dave's leaving do?
Shall I show you my holiday photos?
Mind if I practise my speech?
Do you reckon the lift is haunted?
Are biscuits a breakfast, legally speaking?
How's the diet going, champ?
Can I vent about spreadsheets quickly?
Fancy joining my five-a-side team?
Is it Wednesday? Feels like Wednesday.
Did you take the last teabag?
What did you get for question four?
You okay? You look very focused.
Quick question while you're not busy?
`),
  visitReply: rows(`
Ya ya.
That's right.
Great great.
Excellent.
Yes, I'm phin.
Mi good.
How am I doing?
Ya ya, that's right.
Great great, mi very excellent.
How am I today, boss?
Me is very phin, ya ya.
You are welcome, thank me.
I miss me too, boss.
Yes yes, you are me too.
Me agree with you about me.
Sorry for your welcome.
Ya ya, I will do you.
Nice to meet me.
Long time no me.
Excellent, I am so you.
No problem, your problem.
Me busy. You also me busy.
That's right, very wrong.
Great great, what did me say?
I am fine, and me?
Have a nice me.
Ya ya, same to me.
Mi finish report yesterday tomorrow.
Yes, I'm phin. Very phin phin.
Don't worry, be me.
You say, me forget. Excellent.
Me think so you think.
Good question for you, ya ya.
I call me back later.
Mi good, mi very good good.
Happy birthday to me, boss.
You look handsome, I mean me.
Yes, no, great great.
Excellent idea of mine, yours.
Ya ya, me understand nothing excellent.
Take care of myself, you too.
That's right, I'm you fan.
My pleasure is your pleasure me.
Mi good, how is I?
`),
  visitBye: rows(`
Right, I'll leave you to it.
Cheers then. Good luck in there.
Anyway. Lovely chatting.
Catch you by the kettle.
Don't forget to wash them.
No rush. Well, some rush.
See you at the meeting.
Carry on. You're doing great.
I'll let you crack on.
Ta. Mind the puddle.
Toodle-oo. Aim high, mate.
Right-o. Back to it.
Laters. Keep it tidy.
Bye. This never happened.
`),
  ideadAsk: rows(`
New stage, new idead!
Can you find my cousin a job?
Heard your family works at ABC Corp?
Let's schedule a meeting about this pee.
What if the urinal had a dashboard?
Pee in sprints, not streams.
What if meetings had more meetings?
We monetise the queue. Thoughts?
A urinal, but make it open-plan.
Can ABC Corp sponsor your aim?
Lend me your weekend. For synergy.
Unlimited holiday, taken only at night.
Let's gamify the hand dryer.
Replace chairs with motivation. Big savings.
Can you train my nephew for free?
An app that reminds you to remember.
Pitch this to your dad's boss?
We rebrand Monday as Pre-Friday.
Standing desks, but for sitting.
What if we pivot to soup?
Could you write my self-review?
Loyalty cards for using the loo.
Ask ABC Corp if they need me.
One password for the whole company!
Daily stand-ups. Every hour. Forever.
We sell the echo in here.
Can my dog intern with you?
Blockchain, but it's just a notebook.
Let's outsource our lunch break.
Meetings in the dark save power.
Would ABC Corp buy this tile?
A KPI for every single drop.
Your salary, but paid in exposure.
Could you fix my aunt's printer?
Hot-desking, but the desks are warm.
We A/B test the toilet paper.
Name the mop Employee of Month.
Casual Friday, but formally, on Tuesday.
Get your uncle to invest in me?
Slides about slides. Very meta.
A podcast, recorded right here.
Charge staff rent for their chairs.
Swap the lift for team building.
Can you babysit our quarterly targets?
An AI that attends lunch for you.
My brother needs a reference. Yours.
Let's circle back to the circle.
`),
  ideadFamily: rows(`
I brought the whole family to pee!
Say hello to the family, everyone!
Family day! They all need to go.
Meet my relatives. They're bursting.
Team building, but with my family.
My family loves your office toilets!
`),
  ideadReply: rows(`
Rest in peace, idead.
That idead was born underground.
Ya ya, idead go sleep now.
Great great, very dead.
Excellent. Me dig the hole.
That's right, idead not right.
Yes, I'm phin. Idead not phin.
Me sorry for your lost idead.
Idead say bye bye to me.
Good idead, bad good.
Ya ya, me forget it already.
Mi good. Idead mi no good.
You are genius, I mean me.
Me cry great great tears.
Excellent. Never do, ya ya.
Flower for idead, thank me.
`),
  ideadBye: rows(`
I'll circle back with more ideads!
Hold that thought. I've got worse.
To the whiteboard! Idead time!
Don't steal my ideads, yeah?
Ping me. I'll bring twelve more.
Great session. Very idead-generative.
Think about it. Forever, ideally.
`),
  greetBoss: rows(`
Morning, boss!
Hi boss, how am I doing?
Hello boss, yes, I'm phin.
Boss! Ya ya, great great.
Good night morning, boss!
Hey boss, mi good!
Boss, you are welcome to me.
Excellent to see me, boss!
`),
  greetIdead: rows(`
Hey, Mr. Idead!
Hi Mr. Idead, how am I?
Mr. Idead! Ya ya, excellent.
Morning, Mr. Idead. Mi good!
Leader Mr. Idead! Great great!
Yo, Mr. Idead, I'm phin!
`),
  greetColleague: rows(`
Hi, colleague...
Hey colleague, how am I doing?
Colleague! Long time no me.
Yo colleague, mi good.
Hello colleague, ya ya.
Ah, my colleague. Great great...
Colleague, yes, I'm phin.
Hi colleague, nice to meet me.
`),
  greetCaretaker: rows(`
Hello, caretaker!
Caretaker, how am I doing?
Hi caretaker, mi good, ya ya.
Good day caretaker, great great!
Caretaker! You clean me excellent.
Ya ya, morning, caretaker.
`),
  greetIt: rows(`
Hi IT man, how am I doing?
`),
  itSet: rows(`
Block AI.|Block Skynet.|Block all.|Block me.
Block Wi-Fi.|Block toilet.|Block flush.|Block boss.
Block email.|Block printer.|Block Monday.|Block meetings.
Block Bluetooth.|Block coffee.|Block lunch.|Block chairs.
Block USB.|Block cats.|Block memes.|Block joy.
Block Karen.|Block reply all.|Block fonts.|Block sunlight.
Block passwords.|Block your password.|Block new password.|Block old password.
Block ticket.|Block ticket system.|Block ticket ticket.|Block you.
Block cloud.|Block real clouds.|Block rain.|Block weekend.
Block soap.|Block hand dryer.|Block door.|Block leaving.
`),
  greetDevs: rows(`
Hi team, how am I smelling?
Hello team, do I smell great?
Team! Ya ya, me smells excellent.
Morning, team. How is my nose?
Hi team, mi smell good?
Yo team, I'm smelling phin!
`),
  devsAsk: rows(`
This task is hard.
This task is very hard.
So... this task is hard.
Hard task. Very hard task.
This ticket is hard. Too hard.
The task? Still hard.
We looked. The task is hard.
This task is not easy.
Honestly, this task is hard.
This task got harder overnight.
One task. So hard.
Hard. The task. It is.
`),
  devsMeet: rows(`
Next slide.
Can everyone see his screen?
You're on mute.
Let's take this offline.
Can you zoom in?
I'll write that down.
Any blockers? Besides him?
Is this being recorded?
Let's circle back to that.
Could you share again?
Sorry, you go. No, you.
Two more minutes, then stand-up.
Works on my machine.
Is that in scope?
Can we estimate this stream?
Who's taking notes? Not me.
`),
  devsReply: rows(`
Meeting adjourned, ya ya.
Me need fresh air ticket.
Great great, shower is also task.
I have mute my nose.
Excellent sprint. Please sprint away.
Yes, I'm phin. Barely breathing.
You smell very deployed.
Next slide is soap.
`),
  greetFlat: rows(`
Morning, leader. Morning, colleague. Ya ya.
Hi two bosses, how am I?
Hello leader and leader's echo.
Great great, a duet today.
Leader! Colleague! Excellent to see me.
Ya ya, the choir is here.
`),
  flatLeader: rows(`
You are too kind, genius.
No, YOU are the visionary.
Your emails give me chills.
What a tie! So brave.
Your synergy is showing, superstar.
You typed that so well.
Lovely nodding in that meeting.
My favourite yes-man. Truly.
`),
  flatColleague: rows(`
Boss, even your sneeze inspires.
Your slides made me cry.
Such leadership. Even at urinals!
You aim like a CEO.
Your jokes? Comedy gold, sir.
I agree before you speak.
You smell like a promotion.
Brilliant. Whatever it was. Brilliant.
`),
  plotAsk: rows(`
Are the folks downstairs stressed?
Is the team downstairs stressed?
Are our minions feeling stressed?
Downstairs people: stressed or not?
Is anyone down there stressed?
`),
  plotNo: rows(`
No.
No, not one bit.
Nope. Very relaxed.
Not at all, sir.
No. They even smiled.
`),
  plotYes: rows(`
Yes.
Yes, very.
Yes. Someone cried twice.
Sadly, yes, sir.
Yes. The plant cried too.
`),
  plotOT: rows(`
Great, unpaid overtime!
Lovely. Free overtime for all!
Perfect. Weekend work, no pay.
Excellent! Add three free hours.
Wonderful. Overtime, paid in thanks.
`),
  plotCalm: rows(`
There, there. Tell them we're family.
Calm them. Family doesn't bill hours.
Soothe them. Say "family" twice.
Pat their heads. Mention family.
Send a hug emoji. We're family.
`),
  flatReply: rows(`
I hear nothing. Ya ya.
Family? Me want pay slip.
Great great, very warm lie.
My ear is now on strike.
Excellent plan. For you.
Yes, I'm phin. Overtime no.
Bird talk, very expensive.
Me forward this to me.
Unpaid ear, unpaid everything.
That's right. Wrong, but right.
`),
  sleeperAsk: rows(`
Zzz... hey... how am I?
Morning... wait, how am I doing?
Huh? Oh... how am I today?
Half asleep... how am I?
Zzz... tell me, how am I?
Yo... how am I? Deadline?
Wait... how am I? Zzz...
Sleepy... anyway, how am I?
Zzz... deadline today?
Is it done today, or not yet?
I dreamt you were late.
Not asleep. Tracking the deadline.
Five more minutes... is it finished?
I'm resting my eyes. Deadline?
Was that yesterday's deadline? Or today's?
Wake me when it's done. Today?
`),
  kindAsk: rows(`
Take your time. I've got your back.
Need anything? I'll sort it out.
I told them no overtime for you.
You're doing great. Really.
Mistakes happen. I'll take this one.
No rush. The deadline moved, gently.
I saw your work. Lovely stuff.
Go home on time today, okay?
That client? Leave them to me.
You matter more than the report.
I believe in you. Completely.
Lunch is on me today.
`),
  kindBye: rows(`
Proud of you. See you.
I'm on your side. Always.
Right, you've got this.
Door's always open. Bye for now.
Shout if you need me.
Take care of yourself, yeah?
`),
  kindReply: rows(`
Thanks, boss! I feel ten feet tall.
Thanks, boss! Now watch this.
You're the best. Watch me aim.
Boss, I could fill any bowl.
I'm crying. Only from my eyes.
Thank you! My bladder believes too.
Watch and be proud, boss.
Steady as a rock now. Thanks!
With you behind me? Easy.
Best manager ever. Thank you!
`),
  elderAsk: rows(`
Anything hard, just ask me, okay?
Stuck? Come find me. Any time.
I made that mistake in '98. Relax.
Steady now. I've got you.
Want my old notes? All yours.
No silly questions. Only silly forms.
Breathe out first. Works every time.
I'll check it with you later.
You're learning fast. Faster than me.
That bug? Met it. We'll win.
Heavy week? Hand me half.
Little tip: feet apart, mind calm.
`),
  elderBye: rows(`
Go well, young one.
You know where my desk is.
Easy does it. See you.
Tea later? My treat.
Keep at it. You're fine.
Call me anytime. Truly.
`),
  elderReply: rows(`
Thank you, big bro!
Big bro, you're a lifesaver!
Wise words. Watch this, big bro.
I'll do you proud, big bro!
Teach me forever, big bro.
Thanks! I feel twice as steady.
Big bro knows. Big bro helps.
That's the secret? Thank you!
Noted, big bro. Here goes.
When I grow up: big bro.
`),
  ideasAsk: rows(`
What if urinals had a subscription?
An app that reminds you to blink.
Waterproof tea bags. Think about it.
Let's put the meeting inside a meeting.
Solar torch. Only works at noon.
Silent alarm clocks. Total peace.
A chair for standing on. Standing chair.
Glass hammers, for gentle building.
Umbrellas with holes. You'd feel rain.
Paper shredder that prints it back.
Ice cubes, but pre-melted. Saves time.
A ladder that only goes down.
Left socks only. Halve our costs.
Spoons with a tiny fork hole.
Diet water. Now with less water.
A mirror that shows yesterday. Retro.
Inflatable dartboard. Huge market.
We charge the battery with itself.
`),
  ideasBye: rows(`
Patent pending. Tell nobody.
I'll send a deck. Ninety slides.
Sleep on it. I didn't.
More where that came from. Sadly.
Investors will weep. Bye!
Back to the napkin. Ciao!
`),
  ideasReply: rows(`
Sure. Put it in the bin.
Wow. That is a sentence.
I'll think about it. Never.
Bold. Very bold. No.
Have you told anyone? Don't.
Mm. Science will miss this one.
Noted. Then quietly unnoted.
Incredible. Truly not credible.
My pee has better ideas.
Brilliant. Now let me concentrate.
`),
  curlyAsk: rows(`
Yeah yeah, that's right. Remember that!
That's right, that's right. Remember!
Yeah yeah. Report by five. Remember that!
Yeah yeah, you're working late. Remember that!
That's right, meeting at nine. Remember that!
Yeah yeah, replies are due. Remember that!
That's right, I'm the boss. Remember that!
Yeah yeah, done yet? Remember that!
That's right, budget's tight. Remember that!
Yeah yeah, check your email. Remember that!
That's right, no excuses. Remember that!
Yeah yeah yeah, that's right. Remember!
Yeah yeah, smile on calls. Remember that!
That's right, quality first. Remember that!
`),
  curlyBye: rows(`
Yeah yeah, I'm off. Remember that!
That's right, goodbye. Remember that!
Yeah yeah, carry on. Remember!
That's right, see you. Don't forget!
Yeah yeah, that's right. Bye now.
Yeah yeah, later. Remember everything!
`),
  greetSleeper: rows(`
Morning, boss. Are you awake?
Hi boss... sweet dreams, ya ya.
Shh... mi boss sleep good.
Hello boss, how am I snoring?
Boss! Great great nap.
`),
  greetKind: rows(`
Hello nice boss!
Kind boss! Ya ya, mi happy.
Hi boss, you make me phin.
Good boss! Great great!
Morning, best manager. How am I?
`),
  greetElder: rows(`
Hi, big bro!
Big bro! Ya ya, excellent.
Morning, big bro. Mi good!
Yo big bro, how am I doing?
Senior big bro! Great great!
`),
  greetIdeas: rows(`
Oh no. Hi, ideas man.
Hello ideas guy, ya ya...
Ideas man! Great great... great.
Hi, any new ideas? Please no.
Yo, idea factory. Mi busy.
`),
}
