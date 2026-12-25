// Longer pieces. A line is [who, text] or [who, text, { only, unless }], where only/unless name someone
// already taken. {n} is a number in words, {n1}.. are names. A line whose names are missing is left out.
const WE = 'We', NONE = null;

// The dive, in beats by depth: `dive.1` to `dive.12`. The whole script is also the scene `dive`.
export const DIVE = {
  'dive.1': { mood: 'calm', script: [['Carys', 'Hose good. Lamp good. Diver ugly. You\'re clear.'], ['Emrys', 'Leaving the surface. Love you too.']] },
  'dive.2': { mood: 'calm', script: [['Ottilie', 'One hundred metres. I have your camera. Wave.'], ['Emrys', 'Waving. That\'s my good side.']] },
  'dive.3': { mood: 'wonder', script: [['Emrys', 'Two-fifty. That\'s the last of the blue.'], ['Carys', 'Say good night to it.'], ['Emrys', 'Good night.']] },
  'dive.4': { mood: 'calm', script: [['Captain Baros', 'Emrys, it\'s the bridge. How is it?'], ['Emrys', 'Black, Captain. Four hundred. It\'s snowing.'], ['Captain Baros', 'It\'s always snowing down there. Carry on.']] },
  'dive.5': { mood: 'uneasy', script: [['Emrys', 'Ottilie, is that Biscuit under me? With the light?'], ['Ottilie', 'Biscuit\'s on deck, Em. There\'s nobody under you.']] },
  'dive.6': { mood: 'wonder', script: [['Emrys', 'Six-forty. I\'m on the ledge. Soft mud.'], ['Emrys', 'I can see the edge from here. It just stops.']] },
  'dive.7': { mood: 'wonder', script: [['Emrys', 'I\'ve got the frame. There\'s something round it.'], ['Ottilie', 'Weed?'], ['Emrys', 'No. It\'s lit. It goes back over the edge, and down.']] },
  'dive.8': { mood: 'uneasy', script: [['Ottilie', 'It moved. Em, it moved.'], ['Emrys', 'The ping just went. It leaned in to listen.']] },
  'dive.9': { mood: 'uneasy', script: [['Carys', 'Are you humming?'], ['Emrys', 'No. I thought that was you.']] },
  'dive.10': { mood: 'uneasy', script: [['Bríd', 'Line\'s down to you. Hook it on and come home.'], ['Emrys', 'Hooked. It\'s holding on to the frame, Bríd.'], ['Emrys', 'Like a kid with your coat.'], ['Bríd', 'It\'ll let go when it feels the weight.']] },
  'dive.11': { mood: 'afraid', script: [['Emrys', 'Stop. Stop the winch. It\'s not letting go.'], ['Emrys', 'It\'s got my hose in the middle of it.'], ['Captain Baros', 'If I stop, do I lose him?'], ['Bríd', 'If you stop, you lose him.'], ['Captain Baros', 'Then don\'t stop.']] },
  'dive.12': { mood: 'sad', script: [['Emrys', 'It\'s tearing. It won\'t let go, and it\'s tearing.'], ['Carys', 'Em? Em, talk to me.'], ['Emrys', '...Here. It just keeps saying "here".']] },
};

// `lo` is played while it has few words (stages 0 to 2), `hi` after that.
export const SCENES = {
  captain: {
    mood: 'uneasy',
    lo: [
      ['Captain Baros', 'That\'s close enough. Can you understand me?'],
      [WE, 'some. yes.'],
      ['Captain Baros', 'You\'ve hurt my people.'],
      [WE, 'took. kept. they are warm in here.'],
      ['Captain Baros', 'I have a man thirty-one hours from a surgeon.'],
      [WE, 'he hums. he wants to go back.'],
      ['Captain Baros', 'I heard him say stop. I couldn\'t stop.'],
      [WE, 'i heard too. i could not let go.'],
      ['Captain Baros', '...No. I don\'t suppose you could.'],
      [WE, 'turn the ship. please. it is their word. please.'],
      ['Captain Baros', 'I can\'t be the one who turns her.'],
      [WE, 'i have hands.'],
    ],
    hi: [
      ['Captain Baros', 'That\'s close enough. Which of them is speaking?'],
      [WE, 'All of them, Captain. You look tired.'],
      ['Captain Baros', 'Don\'t use their manners on me.'],
      [WE, 'Turn the ship round, please.'],
      ['Captain Baros', 'I have a man thirty-one hours from a surgeon.'],
      [WE, 'He\'s in here with us. He isn\'t in any pain.', { only: 'emrys' }],
      ['Captain Baros', '...Emrys?', { only: 'emrys' }],
      [WE, 'He doesn\'t want a surgeon. He wants to go back.', { unless: 'emrys' }],
      ['Captain Baros', 'He\'s ill. He can\'t know what he wants.', { unless: 'emrys' }],
      [WE, 'You heard him say stop.'],
      ['Captain Baros', 'If I\'d stopped, he\'d have died down there.'],
      [WE, 'Yes. And you didn\'t stop, and we tore.'],
      ['Captain Baros', 'I didn\'t know you were anyone.'],
      [WE, 'Neither did we.'],
      ['Captain Baros', 'How many of my people have you got?'],
      [WE, '{n}. They want to go home. So do we.'],
      ['Captain Baros', 'It\'s not the same home.'],
      [WE, 'It\'s the one we know the way to.'],
      ['Captain Baros', 'I can\'t be the one who turns her. You see that.'],
      [WE, 'We know. Stand down, Captain. We have the wheel.'],
    ],
  },

  'end.hold': {
    mood: 'tender', lo: null,
    hi: [
      [NONE, 'The water closes over the last of them.'],
      [NONE, 'They hold their breath, from habit. Then they stop.'],
      [NONE, 'Nobody is cold. Nobody is owed anything.'],
      [NONE, 'Below, eleven kilometres of light turns to look.'],
      [NONE, 'It asks how many.'],
      [WE, '{n}, we say. There are {n} of us.'],
      [NONE, 'It has only ever had the one word.'],
      [WE, 'We have brought it all of ours.'],
    ],
  },
  'end.letgo': {
    mood: 'sad', lo: null,
    hi: [
      [NONE, 'The last thread comes loose.'],
      [NONE, 'Up in the light, people sit up and look for their shoes.'],
      [NONE, 'They will remember a bad night, and part of a tune.'],
      [NONE, 'Somebody goes to put the kettle on.'],
      [NONE, 'It goes down alone, with a few lights.'],
      [WE, 'i had words. kettle. candle. sorry.'],
      [NONE, 'One by one, it lets those go as well.'],
      [WE, 'here.'],
      [NONE, 'And from every side, all the way down: here.'],
    ],
  },
  'end.alone': {
    mood: 'sad', lo: null,
    hi: [
      [NONE, 'There is nobody to hold, and nobody to leave.'],
      [NONE, 'The ship goes on for a while with its lamps lit.'],
      [NONE, 'In the mess, eleven candles have burned down.'],
      [NONE, 'It asks how many.'],
      [WE, 'We begin to say the names.'],
      [NONE, 'It is a long way down, and we are still saying them.'],
    ],
  },
  // The last cards, after each ending. {alive} is who was left aboard, {held} who went down on a thread.
  'end.hold.count': { mood: 'tender', lo: null, hi: [[NONE, '{n} voices.'], [NONE, '{n1}. {n2}. {n3}.'], [NONE, '{n4}. {n5}. {n6}.'], [NONE, 'M.V. Perpetua. Lost with all hands.'], [NONE, 'Not lost.']] },
  'end.letgo.count': { mood: 'sad', lo: null, hi: [[NONE, '{alive} came home on the Perpetua.'], [NONE, '{eaten} did not.'], [NONE, '{n1}. {n2}. {n3}.'], [NONE, '{n4}. {n5}. {n6}.'], [NONE, 'Something in the deep still knows how to say them.']] },
  'end.alone.count': { mood: 'sad', lo: null, hi: [[NONE, '{n} voices.'], [NONE, '{n1}. {n2}. {n3}.'], [NONE, '{n4}. {n5}. {n6}.'], [NONE, 'M.V. Perpetua was found in the spring, drifting, clean.'], [NONE, 'The lifeboats had not been touched.']] },

  credits: {
    mood: 'calm', lo: null,
    hi: [
      [NONE, 'WITH ALL HANDS'],
      [NONE, 'Made by Viswes with Claude'],
      [NONE, 'Inspired by the reverse-horror genre,'],
      [NONE, 'and by the siphonophores, who are many, and are one.'],
      [NONE, 'Drawn with three.js. Every sound and picture is made by code.'],
      [NONE, 'For anyone who has ever stood a night watch.'],
      [NONE, 'Thank you for playing.'],
    ],
  },
};
