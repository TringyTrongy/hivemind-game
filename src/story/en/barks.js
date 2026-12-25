// Short things people say out loud. {friend} is filled from ctx; a line that needs one is skipped without it.
export const BARKS = {
  'crew.idle': ['Pet\'s rolling tonight.', 'Four months, no pay. I checked.', 'Who finished the coffee?', 'My knees say weather.', 'Ninety-four metres and no dry socks.', 'That light\'s been going since Vigo.', 'I miss the cable work.', 'Is it Tuesday? It feels like Tuesday.', 'Lovely. More rust.', 'I\'d give a finger for a fresh tomato.', 'If it\'s not painted, it\'s mine to paint.', 'They never tell us anything.'],
  'crew.hear': ['What was that?', 'Something\'s in the vents.', 'Pipes. It\'s just pipes.', 'Hello? ...Hello?', 'That\'s not a noise she makes.', 'Who\'s dropped what?', 'Rats. Big rats.', 'Did that sound wet to you?', 'If that\'s you, Ewan, it isn\'t funny.', 'Right. I\'m not looking at that.'],
  'crew.see': ['Oh God. It\'s out. It\'s out!', 'What is that? What IS that?', 'It\'s on the ceiling!', 'Get away! Get away from it!', 'That\'s from the tank!', 'Run! Don\'t look, run!', 'It\'s got lights in it!', 'No. No, no, no.', 'Somebody hit the alarm!', 'It\'s looking at me!', 'There\'s more of it!'],
  'crew.lost': ['Where did it go?', 'It was right there.', 'It\'s not gone. Don\'t say gone.', 'Look up. Always look up.', 'I can\'t see it. That\'s worse.', 'Nobody move a minute.', 'Keep your back to something.', 'It went in the wall. In the wall!', 'Are we alone? Say we\'re alone.'],
  'crew.lamp_out': ['Who\'s on the lights?', 'That\'s the third bulb tonight.', 'Torch. Where\'s my torch?', 'I don\'t like that at all.', 'It didn\'t blow. It got pulled.', 'Stay put. I\'ll find the switch.', 'Blue? Why\'s it gone blue?', 'I can\'t see my own hand.', 'That was a new bulb.'],
  'crew.body_found': ['Hey. Hey, get up. Please get up.', 'Someone\'s down! Man down!', 'No pulse. There\'s no pulse.', 'They\'re cold. They\'re so cold.', 'Fetch Farida! Somebody fetch Farida!', 'We were only just talking.', 'Who did this?', 'Cover them up. Use my coat.', 'Oh, love. Oh, no.'],
  'crew.friend_taken': ['{friend}! It\'s got {friend}!', 'Let go of {friend}!', 'Where\'s {friend}? Where did they go?', 'That was {friend}. That was {friend}.', 'Not {friend}. Come on. Not {friend}.', 'I had their hand. I had it.', 'Give them back!', 'They were shouting, and then they weren\'t.', 'It just folded up round them.', 'They\'re in there. I can see a light.', 'Pull! Somebody help me pull!'],
  'crew.panic': ['I want to go home.', 'Open the door! Open it!', 'There\'s no boats on this side!', 'It\'s in the walls, it\'s in the walls!', 'Somebody tell me what to do!', 'I can\'t remember the way up!', 'Not like this. Not wet.', 'My legs won\'t go.', 'Pick up. Pick up. Pick up.', 'Our Father, who art, who art...'],
  'crew.plead': ['Please. I never touched the tank.', 'I only do the laundry!', 'I fed you! I was the one who fed you!', 'Wait. Wait. What do you want?', 'You can have my boots. Anything.', 'I\'m nobody. I just work here.', 'Put me down. Please put me down.', 'I won\'t say where you are.', 'I\'ll open it. I\'ll open all of it.', 'I\'m on the list. Check the list.'],
  'crew.host_suspect': ['You all right? You look wet.', 'Say something, mate.', 'Why are you walking like that?', 'Your eyes are doing something.', 'What\'s that on your neck?', 'You never use my first name.', 'You\'re not blinking.', 'Have you been crying?', 'Since when are you left-handed?', 'Go and see Farida. I mean it.'],
  'crew.host_seen': ['That\'s not them! That\'s not them!', 'There\'s a string! In the head!', 'It\'s wearing them!', 'Get back! It\'s in there!', 'I know you. That isn\'t you.', 'Don\'t shoot! ...Shoot!', 'The neck! Look at the neck!', 'Fight it! Come on, fight it!', 'They\'d never do that!', 'Let go of them!'],
  'crew.called': ['Over here a second.', 'Give me a hand with this?', 'Come and look at this.', 'Got a minute?', 'You\'ll want to see this.', 'Quick, before the bosun comes.', 'Can you hold this for me?', 'Is this yours?', 'Here. No, here. Closer.', 'It\'s easier if you come to me.'],
  'crew.called_reply': ['What is it now?', 'Coming, coming.', 'This had better be good.', 'If it\'s the toilet again, no.', 'On my way.', 'What, up there?', 'One second. Boots.', 'You sound funny. Hang on.', 'Fine. But I\'m sitting down after.', 'Where are you? Oh.'],
  'guard.idle': ['Six weeks, they said. Easy money.', 'What are we guarding it from?', 'I get seasick in the bath.', 'Nobody signs in. There\'s a sheet.', 'Someone\'s had my chair.', 'All quiet. I hate all quiet.', 'Radio check. ...Anybody?', 'I\'ve guarded a zoo. This is worse.'],
  'guard.search': ['Checking the vents.', 'Cover the ceiling.', 'Come on out. Nobody\'s cross.', 'Slow. Slow. Look up.', 'Something wet went this way.', 'I\'ve got movement. Maybe.', 'They pay us for this? They don\'t.', 'Keep the lamp on it.', 'Clear. ...Mostly clear.', 'If it moves, say so. Then shoot.'],
  'guard.attack': ['There! Shoot it!', 'Contact! Contact!', 'Aim for the lights!', 'It\'s coming apart!', 'Keep it in the lamp!', 'Don\'t let it touch you!', 'Back to the door!', 'Why won\'t it stay down?', 'I put one out! I put one out!', 'Hit it again!'],
  'guard.reload': ['Reloading!', 'I\'m out! Cover me!', 'Changing! Don\'t stop!', 'Jammed. It\'s jammed!', 'Last one after this!', 'Hold on, hold on, hold on.', 'Empty! Somebody shoot!', 'Where\'s the other mag?'],
  'burner.idle': ['Mind your eyes.', 'Gas is half. Half\'s fine.', 'Can\'t hear a thing in this mask.', 'Nice bead, that.', 'Don\'t touch it. Everyone touches it.', 'It ticks when it cools. Listen.', 'Nobody stands near me at lunch.', 'Who moved my striker?'],
  'burner.attack': ['It doesn\'t like this! Look at it!', 'Stay behind me! Not behind the tank!', 'Come on. Come closer.', 'Shut your eyes, everyone!', 'That\'s right. Back you go!', 'I can do this all night. I\'ve gas.', 'It smells like low tide.', 'Back in the dark!', 'Gas is low! Gas is low!'],
  'suit.wake': ['Suit\'s live. Step away from the door.', 'Pressure good. Air good. I\'m walking.', 'I\'ve seen you before. On his camera.', 'Half a tonne says you stop there.', 'You had my brother. That\'s all you get.', 'I can hear you humming. Don\'t.', 'Seals are green. Nobody open me.', 'He was fine until he met you.'],
  'officer.order': ['Close that door. Now, please.', 'Everyone off this deck!', 'Two by two. Nobody goes alone.', 'You. Ring the bridge.', 'Calm down. That\'s an order.', 'Leave the bags! Leave them!', 'Stand still and say your name!', 'Mess hall. Count off when you get there.', 'Nobody touches them. Nobody.', 'Is that all of you? Is that everyone?'],
  'captain.idle': ['I\'m from Szeged. We\'ve no sea at all.', 'Tea\'s cold. Tea\'s always cold.', 'Read me the names again.', 'One man. Then one more. Then one more.', 'I know what you think of me, Nazim.', 'I know all their birthdays.', 'Four days, on the small motor. Then four.', 'There\'s a river at home. It\'s flat.'],
  'captain.order': ['Nazim, hold your course.', 'Seal the stair. Nobody comes up alone.', 'Winnie, keep calling them.', 'Nobody shoots one of mine.', 'Lamps on the windows. All of them.', 'Cosmin. Breathe. Then report.', 'We do not turn this ship.', 'Count them again.'],
  'captain.attack': ['That\'s far enough.', 'Not on my bridge.', 'You\'ve had enough of my people.', 'Stay out of their mouths!', 'I can\'t miss. There\'s so much of you.', 'Come through me, then.', 'Hands off that wheel!', 'I am still the captain of this ship.'],
  'captain.plead': ['Take me. Leave the rest of them.', 'Don\'t use her voice. Please.', 'They trusted me to get them home.', 'If any of you are in there, I\'m sorry.', 'Tell me what you want. In words.', 'I\'d turn, if it were only me.', 'How many? Just tell me how many.', 'He needs a surgeon. That\'s all this is.'],
};

// Heard only on that deck, mixed into crew.idle.
export const DECK_IDLE = {
  1: ['Water on the floor again.', 'It follows the light. Or it did.', 'Don\'t tap the glass.', 'She says good night to it. Every night.', 'The institute rang again.', 'Level\'s down two centimetres. Odd.', 'It was up this end a minute ago.', 'It\'s smaller in the mornings.'],
  2: ['Happy birthday, kid. Act surprised.', 'Whose washing is this?', 'Somebody\'s singing in the pipes.', 'Save a slice for the night shift.', 'The dryer\'s eaten another sock.', 'It\'s midnight. Candles. Go, go.', 'Close the door, you\'ll let the heat out.', 'Eleven\'s nearly nineteen.'],
  3: ['She\'s never stopped. Touch something.', 'Fuel\'s from the bottom of the tank.', 'Steam on the port side. Mind yourself.', 'Chief\'s got her ear to the pipe again.', 'Somebody chalked a face on the pump.', 'Forty-six degrees. Bit of a chill.', 'You stop hearing it. Then you miss it.', 'Don\'t lean on that. Or that.'],
  4: ['Water\'s up another hand.', 'Keep the lamps on it.', 'Something nudged the stack.', 'There\'s lights down there. Ours?', 'If I sneeze, this whole lot goes.', 'Who\'s that humming?', 'The boxes are knocking. In time.', 'It\'s not even our cargo.'],
  5: ['There\'s lights under us. Look.', 'Count\'s short again.', 'The sea\'s the wrong colour.', 'Don\'t stand under the hook.', 'She\'s wallowing. No engine.', 'I\'ve got rain in my boots. From above.', 'Who\'s that by the rail? Who is that?', 'We should have been paid for this.'],
  6: ['Keep your voice down. She\'s thinking.', 'Nobody below is answering.', 'The compass swung by itself just now.', 'Small motor\'s holding. Just.', 'There\'s a light on in every wave.', 'She learned all our birthdays.', 'Wipe your boots. Even tonight.', 'Four knots. I can walk four knots.'],
  7: ['It\'s warm in here. It\'s never warm.', 'You can see your own shadow. On the roof.', 'The doors are knocking.', 'Is it morning down there?'],
};

// Two people talking: [a, b].
export const CHAT = {
  0: [
    ['Did you get paid?', 'Did you get paid?'],
    ['What\'s for dinner?', 'Same as yesterday, but later.'],
    ['How long to port?', 'Thirty-one hours. Same as this morning.'],
    ['Did you sleep?', 'I lay down and listened.'],
    ['That\'s my mug.', 'It was in the sink. Law of the sea.'],
    ['They say it sings.', 'They say we\'ll be paid.'],
    ['Is it meant to make that noise?', 'Which noise?'],
    ['How\'s Emrys?', 'Humming. Don\'t ask me.'],
    ['Why\'s the captain still up?', 'You ask her.'],
    ['Has Pet ever broken down?', 'Not once. Touch wood. No, wood.'],
    ['What\'s it worth, the thing?', 'Four months\' wages, I hope.'],
  ],
  1: [['One fish or lots of fish?', 'Ask Rui. He\'s got money on it.'], ['Is that crack bigger?', 'What crack?'], ['Does it sleep?', 'Only when you watch it.'], ['What does it eat?', 'Nothing yet. That\'s what bothers me.']],
  2: [['Eleven candles?', 'He can count the rest himself.'], ['Hear that? In the vent?', 'That\'s Ewan. He snores in two keys.'], ['Marisol\'s quiet tonight.', 'She\'s been quiet since Vigo.'], ['What did you get him?', 'I signed the card. Twice.']],
  3: [['What happens if she stops?', 'She doesn\'t.'], ['Why\'s that boarded up?', 'So we don\'t ask.'], ['Has the chief said about wages?', 'She said nothing, very loudly.'], ['Desta and Ibrahim still not talking?', 'It was a very good bicycle.']],
  4: [['Can you swim?', 'I can float. With help.'], ['What are the lamps for?', 'So it stays over there.'], ['That\'s Emrys, humming.', 'Through six inches of steel?'], ['How deep is it now?', 'Ask me from up here.']],
  5: [['How many went below?', 'More than came up.'], ['Is that lightning?', 'Not from down there it isn\'t.'], ['We could take the boat.', 'Out there? With that under it?'], ['Who told you to come up?', 'The radio. It was very polite.']],
  6: [['What speed are we making?', 'Don\'t ask that up here.'], ['She should sleep.', 'You tell her. I did.'], ['Is it true, about the hold?', 'Nobody\'s rung to say it isn\'t.'], ['Which way is it going?', 'Same way we are. Exactly.']],
};
