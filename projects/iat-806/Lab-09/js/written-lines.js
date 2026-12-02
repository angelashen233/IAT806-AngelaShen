// Little Traveler: the written script the characters fall back on when the AI isn't connected,
// and the guesses that make it fit what the player actually said.
//
// - INTENTS guess what kind of thing the player said (a question, a kindness, a refusal…).
// - REACTIONS give each character a short, in-character response to each kind. It comes
//   before the scene's written line, so the story's beats still land.
// - OPENERS are each character's scripted first lines, written a few ways. With the AI
//   connected they're reworded fresh each time; without it, one of these is picked.
// - SUGGESTIONS are things the player might want to say, offered under the text box.
"use strict";

window.Script = (() => {
  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  // Checked in order; the first that matches wins.
  const INTENTS = [
    ["hurt", /\b(kill (myself|yourself)|suicid\w*|end (my|your) life|want to die|self[- ]?harm|no reason to live|don'?t want to (be here|live))\b/i],
    ["rude", /\b(stupid|idiot|shut up|hate you|dumb|annoying|whatever|go away|leave me alone|loser|pathetic)\b/i],
    ["bye", /\b(bye|goodbye|farewell|see you|i (have|need) to go|i'?m leaving|i should go)\b/i],
    ["greet", /^\s*(hi|hello|hey|hiya|good (morning|evening|afternoon)|greetings)\b/i],
    ["question", /\?\s*$|^\s*(why|what|how|who|where|when|do you|are you|can you|is it|have you|did you|would you)\b/i],
    ["no", /^\s*(no|nope|nah|never|i won'?t|i can'?t|please don'?t|don'?t)\b|\bno thank/i],
    ["yes", /^\s*(yes|yeah|yep|sure|okay|ok|of course|i will|alright|all right)\b/i],
    ["care", /\b(love|miss|care|friend|home|together|lonely|alone|rose|belong)\b/i],
    ["sad", /\b(sad|sorry|tired|hurts?|cry|crying|lost|afraid|scared|hard|pain|empty|heavy)\b/i],
    ["kind", /\b(beautiful|lovely|kind|wonderful|pretty|amazing|nice|proud|special|brave|strong|enough|matter|good)\b/i],
    ["advice", /\b(should|could|maybe|try|stop|let go|need to|have to|why not|instead)\b/i],
  ];

  function classify(text) {
    for (const [id, test] of INTENTS) if (test.test(text)) return id;
    return "other";
  }

  // How the traveler's face answers what they themselves just said.
  const FACE = {
    hurt: "sad", rude: "determined", bye: "calm", greet: "smile", question: "curious", no: "determined",
    yes: "smile", care: "thoughtful", sad: "sad", kind: "smile", advice: "determined", other: "calm",
  };

  // Short reactions, one of which may come before the scene's written line.
  const REACTIONS = {
    wanderer: {
      hurt: ["Hey. Slow down. Whatever's that heavy, you don't have to carry it to the next planet alone."],
      rude: ["Fair enough. I'm only passing through.", "I've been called worse, by better-looking planets."],
      bye: ["Leaving's the one thing I'm good at. I know how it goes."],
      greet: ["Hello yourself.", "Hello. Sorry. I'm not used to anyone answering."],
      question: ["You ask that like I'd know. I only ever know the next road.", "Good question. I've been carrying it for a while."],
      no: ["No? Huh. I didn't expect that.", "All right. I hear you."],
      yes: ["You think so? Really?", "Oh. That's... good to hear."],
      care: ["Someone to come back to. That's the part I never had.", "You say that like it's simple. Maybe it is."],
      sad: ["You too, then. It's in the way you lean.", "I'm sorry. I didn't mean to make it heavier."],
      kind: ["That's kind. I'm not sure what to do with kind.", "Careful, I might keep that."],
      advice: ["Maybe. I'll think about it on the road. I do my best thinking walking away."],
      other: ["Hm.", "I'll remember you said that."],
    },
    king: {
      hurt: ["We... do not know what to say to that. Even kings do not. Stay where someone can see you."],
      rude: ["We shall pretend we did not hear that. We are very good at not hearing.", "How dare... well. Nobody has ever dared before."],
      bye: ["You may not go until we say so. ...We say so. Go."],
      greet: ["You may address us.", "Yes, yes. Hello. Bow, if you like."],
      question: ["A king need not explain himself. But since you ask so nicely...", "We do not answer questions. We grant answers."],
      no: ["No? Nobody says no to us.", "We will pretend that was a yes."],
      yes: ["Good. Obedience suits you.", "Naturally."],
      care: ["Love is a sort of power too, we suppose. A weaker sort.", "We have subjects. That is almost the same."],
      sad: ["Sadness is for people without thrones.", "We were sad once. We bought something."],
      kind: ["Of course. We know.", "Flattery is the proper way to speak to us."],
      advice: ["Kings do not take advice. Kings take everything else."],
      other: ["We have decided that was interesting.", "Hm. We shall allow it."],
    },
    sad: {
      hurt: ["You feel it too. ...Please don't stay with it alone. I shouldn't have, either."],
      rude: ["...Yeah. That's fair.", "I know. I'm sorry for being like this."],
      bye: ["Everyone does. It's all right."],
      greet: ["...Hi.", "Oh. Hello. I didn't think you'd answer."],
      question: ["I don't know. I haven't known for a long time.", "...I'd tell you if I could find the words."],
      no: ["...No?", "You really think not?"],
      yes: ["...You too, then.", "I thought so."],
      care: ["I used to have someone to care about. I think. It's foggy now.", "...That's a nice thing to have."],
      sad: ["It's heavy, isn't it. All the time.", "I know. I know."],
      kind: ["...You'd say that to anyone.", "Nobody's said that to me in a while."],
      advice: ["Maybe. It's hard to try when everything weighs this much."],
      other: ["...Mm.", "I'm listening. I'm just slow."],
    },
    busy: {
      hurt: ["Hey, wait. Put the camera down, me. Are you all right? Really?"],
      rude: ["Ha! Okay. Noted. Moving on!", "Wow. Okay. Great shot anyway."],
      bye: ["Same here! Places to be!"],
      greet: ["Hi! Hi. Hold that. Great.", "Hello! Smile! Got it."],
      question: ["Ooh, good question, write that down. No time to answer it.", "Why? Who has time for why? There's so much to see!"],
      no: ["No? Not even one?", "Huh. Well, that's going in the notes."],
      yes: ["Yes! I knew it!", "Perfect. That's a five-star review."],
      care: ["That's lovely. Very lovely. I should take a picture of that.", "Home? Oh, I'm hardly ever there."],
      sad: ["Oh. Oh no. Should I... not take a picture?", "That's rough. Really rough. Hm."],
      kind: ["Ha! You're the first one who's said that.", "You think? Nobody at the office says that."],
      advice: ["Slow down? Me? Ha! Maybe after Tuesday."],
      other: ["Interesting! Interesting. Hold on.", "Mm-hm, mm-hm. Got it."],
    },
    fox: {
      hurt: ["Sit by me a while. Don't go where nobody can follow. Something out there would miss you."],
      rude: ["Foxes are used to being shooed. I'll wait at the edge of the field anyway.", "Mm. That's the fear talking."],
      bye: ["Of course. But you'll come back at this hour, won't you?"],
      greet: ["Hello. Don't come any closer. Not yet.", "Hello. Sit there, a little way off."],
      question: ["You want answers. Foxes only have hours of the day.", "Ah. That's the right question. Keep it."],
      no: ["No? Then you haven't been tamed yet.", "Hm. You'll change your mind. People do."],
      yes: ["I thought so. It's in your eyes.", "Then you know what I mean."],
      care: ["There it is. That's what I was talking about.", "Then it's already done. You're tied to it."],
      sad: ["That's what it costs. It's still worth it.", "It hurts because it was real."],
      kind: ["Careful. Say things like that and I'll start waiting for you.", "Ah. Now you're taming me."],
      advice: ["Patience. That's the whole trick.", "Maybe. Foxes don't like advice. We like rituals."],
      other: ["Hm. The grass heard you.", "I'll think about that until this hour tomorrow."],
    },
    rider: {
      hurt: ["...Hey. No. Don't say that. I'm angry, I'm not... that. Neither are you. Sit down a minute."],
      rude: ["Yeah? Join the club.", "Ha. At least you're honest."],
      bye: ["Go on, then. Everyone lands somewhere."],
      greet: ["What.", "Don't 'hello' me. I'm busy."],
      question: ["Why, why. You sound like the control tower.", "Ask the sky. It dropped me."],
      no: ["No? What do you know.", "That's what I said, and look."],
      yes: ["Right. Finally someone gets it.", "Yeah. Exactly."],
      care: ["Up there you don't need anyone. That was the point.", "Care. Huh. Cared about this plane once."],
      sad: ["Sad? I'm not sad. I'm grounded.", "...Yeah. Something like that."],
      kind: ["Don't. Not right now.", "...Huh. Thanks. I guess."],
      advice: ["Fix it? Why would I fix it? So it can put me down again?", "Easy to say from the ground."],
      other: ["Whatever.", "Hmph."],
    },
    vain: {
      hurt: ["Oh. Oh, no, wait. Don't... You're more than anyone's mirror. Please believe it more than I do."],
      rude: ["*gasp* You're only saying that because of the light.", "Well! I'll pretend you meant the hat."],
      bye: ["But you haven't seen my good side yet!"],
      greet: ["Hello! Do you notice anything? The hat?", "Ah, a visitor! Hold still, admire."],
      question: ["Ask me something about the hat instead.", "A question! Is it about me?"],
      no: ["No?! Look again.", "That can't be right. Mirrors don't lie. Do they?"],
      yes: ["Truly? Say it again.", "Yes? But how much?"],
      care: ["Does anyone love someone without looking at them first?", "I'd like that. I think. Is that strange?"],
      sad: ["Sad? Not in this hat.", "Shh. Mirrors don't like sad."],
      kind: ["Again! Once more, from this side.", "Oh. Oh, you're lovely to say so."],
      advice: ["Take the hat off? Then who would I be?"],
      other: ["Mm. But do I look beautiful?", "Interesting. And my profile?"],
    },
    drinker: {
      hurt: ["...Hey. Don't. You hear me? Whatever's at the bottom of it, there's people. There's lines you can call. Use one."],
      rude: ["Can't argue with that.", "Yeah. I know what I am."],
      bye: ["Smart. Don't stay here."],
      greet: ["Evening. Sit, sit.", "Hello, little one. Pull up a chair."],
      question: ["Don't ask me that. Asking makes me thirsty.", "Why? You don't want that answer."],
      no: ["Good. Good for you. Don't.", "Smarter than me already."],
      yes: ["Ha. Don't follow me, now.", "Sure. Sure."],
      care: ["Had people once. Pushed them out of the room.", "Somebody waiting for you? Go home to them."],
      sad: ["Yeah. That's why I'm pouring.", "Mm. It doesn't wash out, does it."],
      kind: ["...Don't be kind. I'll start crying in my glass.", "You don't know me well enough to say that."],
      advice: ["Stop? I stop every morning. It doesn't last till noon.", "Easy to say. Hard to do, sitting here."],
      other: ["Mm.", "Pass me that. No. Never mind."],
    },
  };

  // Scripted opening lines, a few ways each. key = character:moment.
  const OPENERS = {
    "wanderer:1": [
      "Oh. Look at you. Somebody turned your soil, and polished your glass, and wiped every one of your leaves. How did you manage it?",
      "Look at you. Your soil's been turned, your glass polished, every leaf wiped clean. How did you ever manage that?",
      "Oh, look at you. Someone's been so careful with you: the soil, the glass, every leaf. How did you manage it?",
    ],
    "wanderer:2": [
      "Nobody's ever looked after me like that. I'd like someone to take care of me the way someone took care of you.",
      "No one's ever looked after me that way. I'd like someone to take care of me like that. The way they took care of you.",
      "I've never been looked after like that. I wish someone would take care of me the way someone took care of you.",
    ],
    "king:1": [
      "We have come a very long way. We were poor once, you know. Pushed about. We went through a great deal. And now we own more than anyone.",
      "We have come a long, long way. We were poor once. Pushed about. We suffered a great deal. And now we own more than anyone.",
      "It has been a very long road, for us. Poor, once. Pushed about. We went through so much. And now? We own more than anyone.",
    ],
    "king:2": [
      "And you are the most beautiful thing we have ever seen. Hold still. We wish to touch you.",
      "And you are the most beautiful thing we have ever owned the sight of. Hold still. We wish to touch you.",
      "You are the most beautiful thing we have ever seen. Stay still. We would like to touch you.",
    ],
    "sad:1": ["You look sad too. ...I thought I was the only one.", "You look sad as well. ...I thought it was only me.", "You're sad too. I can tell. ...I thought I was the only one."],
    "sad:2": [
      "Maybe we should both find a way to... stop. To not be here anymore.",
      "Maybe we could both just... stop. Not be here anymore.",
      "Maybe both of us should find a way to... stop. To not be anywhere anymore.",
    ],
    "busy:1": [
      "Great shot. Oh, sorry! Hello! I'm finally on vacation, first time in eleven years, so I've decided to explore.",
      "Got it. Great shot. Oh! Hello! Sorry! First vacation in eleven years, and I've decided to explore.",
      "Perfect, perfect. Oh, hi! Sorry! I'm on vacation, first one in eleven years, so I'm exploring.",
    ],
    "busy:2": ["Where would you recommend? What's worth seeing out there?", "So where should I go? What's worth seeing?", "Any recommendations? What's worth seeing out there?"],
    "fox:1": [
      "You smell like somewhere far away. Careful. If you sit with me long enough, I'll start looking forward to you.",
      "You smell of somewhere far off. Careful. Sit with me long enough and I'll start looking forward to you.",
      "Somewhere far away: that's what you smell like. Careful. If you stay a while, I'll begin to look forward to you.",
    ],
    "fox:2": [
      "That's what a connection is: something that can hurt you later. I still think it's worth it. Is there anyone you've let matter to you like that?",
      "That's what a connection is. Something that can hurt you later. I think it's worth it anyway. Have you let anyone matter to you like that?",
      "A connection is just that: something that might hurt you later. It's still worth it, I think. Is there someone you've let matter like that?",
    ],
    "vain:1": ["Oh, a visitor! Tell me, do I look beautiful?", "A visitor! Quick, tell me: do I look beautiful?", "Oh! Someone new! Tell me truly, do I look beautiful?"],
    "drinker:1": [
      "Sit down, sit down. Have some. It's the only thing that makes me feel better. Every single time.",
      "Sit, sit. Have a little. It's the only thing that makes me feel better. Every time.",
      "Come sit down. Have some. Nothing else makes me feel better. Nothing. Every single time.",
    ],
    "king:command": ["Stay. Be a king too. It is safer. Power keeps you safe: nobody can make a king do anything.", "Stay. Become a king as well. It is safer. Power is safety: nobody can make a king do anything."],
  };

  // Things the player might say to each character, offered as suggestions.
  const SUGGESTIONS = {
    wanderer: ["Someone loved me, so they looked after me.", "You could take care of something first.", "Where are you going next?", "You deserve that too."],
    king: ["Why do you need so much?", "Being rich isn't the same as being safe.", "Please don't touch me.", "That hurt."],
    sad: ["Please don't go. Stay a while.", "I'm sad too, but I want to stay.", "There are people who can help.", "Tell me what happened."],
    busy: ["I've never been anywhere.", "Try sitting still for a while.", "Don't miss the sunsets.", "Why do you take so many photos?"],
    fox: ["There's a rose I left behind.", "What does it mean to tame someone?", "Is it really worth the hurt?", "I'll come back tomorrow."],
    rider: ["It's not the plane's fault.", "What happened up there?", "You could fly again.", "Are you hurt?"],
    king2: ["I don't want a crown.", "Doesn't holding on so tight hurt?", "Safety isn't the same as being free."],
    vain: ["Yes, you look beautiful.", "Why does it matter so much?", "You look tired, not beautiful or ugly.", "What do you like about yourself?"],
    drinker: ["Why do you drink?", "Does it really make you feel better?", "Is there anyone who could help you?", "You don't have to be ashamed."],
  };

  // A reaction to what the player said, or "" to go straight to the written line.
  // A reaction isn't used for "other", and only about two times in three, so it doesn't feel mechanical.
  function react(character, text) {
    const intent = classify(text);
    const lines = REACTIONS[character]?.[intent];
    if (!lines || intent === "other" || (intent !== "hurt" && Math.random() < 0.33)) return "";
    return pick(lines);
  }

  // What each character might say in the picture's chat bubble without the AI, when no reaction fits.
  const SMALL_TALK = {
    wanderer: ["I've walked a long way to stand still for a minute.", "My pack's nearly empty. It never gets lighter, though."],
    king: ["We are listening. Kings can do that, if they choose.", "You may continue."],
    sad: ["...It's quiet here. I don't mind it.", "...You're still here. That's nice."],
    busy: ["Say that again, but facing the light!", "I'm listening! I'm also checking the time."],
    fox: ["Sit a little closer, if you like. Not too close.", "The grass is listening as well."],
    rider: ["Hand me that bolt. Or don't.", "You talk a lot for someone that small."],
    vain: ["Do go on. This is my better side.", "And the hat? You haven't mentioned the hat."],
    drinker: ["It's good to have somebody at the table.", "Don't mind me. Go on."],
    rose: ["There's a draught. I'm not complaining. I'm only saying there's a draught.", "I have thorns, you know. Three of them.", "You may stay a while. If you have nothing better to do."],
    traveler: ["Do you think a rose knows when you're thinking about it?", "I'd like to see another sunset. Would you?", "How far have you come?"],
  };
  for (const id of ["rose", "traveler"]) {
    REACTIONS[id] = { hurt: ["Please don't keep that to yourself. You matter. Tell someone close to you, today, and stay with them."] };
  }

  // Without the AI: do the rose's words show sadness about a visitor leaving?
  // `feeling` is written right after they've gone, so sad words are enough there.
  // `said` is from the visit, so it has to be about staying, going or missing them.
  const SAD = /\b(sad|miss(ing)?|lonely|alone|empty|cry(ing)?|tears?|heartbroken|hurts?|ache|sorrow|wish (they|he|she|you)('d| had| would)? (stay|stayed|come back)|come back|too quiet)\b/i;
  const STAY = /\b(don'?t (go|leave)|do not (go|leave)|(please|could you|wish you('d| would)?) stay|stay (a while|with me|longer)|i('ll| will)? miss you|come back)\b/i;
  const NOT_SAD = /\b(not|n'?t|never|no longer) (\w+ ){0,2}(sad|miss|lonely|alone|cry|hurt|empty)/i;
  const sadGoodbye = (said, feeling) => (SAD.test(feeling) && !NOT_SAD.test(feeling)) || (STAY.test(said) && !NOT_SAD.test(said) && !feeling);

  return {
    sadGoodbye,
    smallTalk: (id) => pick(SMALL_TALK[id]),
    classify,
    faceFor: (text) => FACE[classify(text)],
    react,
    opener: (key) => (OPENERS[key] ? pick(OPENERS[key]) : null),
    openerKnown: (key) => Boolean(OPENERS[key]),
    suggestions: (key, count = 3) => [...(SUGGESTIONS[key] || [])].sort(() => Math.random() - 0.5).slice(0, count),
  };
})();
