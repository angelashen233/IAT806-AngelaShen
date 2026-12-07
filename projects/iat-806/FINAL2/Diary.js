// The diary of the person on the bench. They aren't a real person, and these aren't pages from a real
// diary: they were written for this project, generalizing what the research describes (one hurt spilling
// over everything, sounding fine, feeling louder than thinking) without anyone's private words.
// Following the 9-8-8 media guidance, there are no methods, and it shows what helped: people, time, and
// reaching out for support.
//
// The first page is always open. Each layer of sand (each butterfly that reaches them) opens the next one,
// and the page ends with what that butterfly's visitor wrote, so no two visitors read quite the same diary.

const DIARY = [
  ["Monday, I think",
    "Came to the bench again. I can't remember the last time I was hungry. Everyone asks how I am and I say tired. It isn't a lie. It just isn't the whole thing. The mountains don't ask anything. I like that about them."],
  ["Tuesday",
    "Lay down on the bench instead of sitting. A butterfly landed on my shoulder and stayed, like it had nowhere better to be. Me neither."],
  ["Wednesday",
    "Somebody left words in the meadow. I read them twice. I didn't feel anything, but I read them twice, which is more than I've done with anything this week."],
  ["Thursday",
    "Bad night. One thing went wrong, and by midnight it had spread over everything: my work, my friends, me. In the morning it was smaller again. I want to remember that. It gets smaller in the morning."],
  ["Friday",
    "Propped myself up on one elbow to watch the lake. My arm went numb and I laughed, out loud, by myself. I'd forgotten what that sounds like."],
  ["Saturday",
    "Sat up properly. The sun was over the mountain for the first time since I started coming. My sister sent a picture of her dog in a hat. I didn't answer, but I didn't delete it either."],
  ["Sunday",
    "I've been telling everyone I'm fine. I'm good at it. Today I wondered what it would be like to say the true thing to one person. Only one."],
  ["Monday again",
    "Answered my sister. Told her the dog looked ridiculous. She called straight away, and I let her, and we talked about nothing for twenty minutes. Nothing was nice."],
  ["Tuesday",
    "Some days the feeling is so loud I can't hear myself think. Today I didn't try to think my way out of it. I sat with it, and someone sat with me, and it passed the way weather does."],
  ["Wednesday",
    "Told my sister the true thing. Not all of it. Enough. She didn't panic. She asked if I'd talk to someone, and I said maybe, and she said maybe is a good start."],
  ["Thursday",
    "Called 9-8-8 with my sister beside me. My voice shook. The person on the line was kind and slow and didn't hurry me. I have an appointment next week. I wrote it on my hand so I wouldn't forget."],
  ["Friday",
    "Not fixed. I don't think fixed is a thing. But there was more of me today than yesterday, and other people's words are mixed in with mine like sand, every colour."],
  ["Saturday morning",
    "Hungry! Actually hungry. Going for breakfast with a friend. I'll leave the bench for whoever needs it next. If that's you: hello. The butterflies stay. So do the mountains. So did I."],
];

// Getting to know them. Like the diary, they aren't a real person. They share a little more with each layer
// of sand, the way people open up once they feel listened to. [how many layers, what they tell you]
const KNOW = [
  [0, "They come to this bench most mornings. Right now they're lying down. They're tired, and they're listening."],
  [1, "They like this view because the mountains don't ask them anything."],
  [3, "Their name is Sam. They work at a plant nursery, and they used to love it."],
  [4, "A few weeks ago one thing went wrong, and it felt like it spread over everything else."],
  [5, "They have a sister who sends them pictures of her dog wearing hats."],
  [6, "When people ask, they say \"fine\" or \"tired\". It's what they're best at saying."],
  [8, "Some days the feeling is so loud they can't hear themselves think."],
  [9, "They told their sister the true thing, and she didn't panic."],
  [10, "They called 9-8-8 with their sister beside them, and they have an appointment next week."],
  [12, "They're hungry again. They've gone for breakfast with a friend."],
];

function updateKnow(layers) {
  let told = KNOW.filter(([after]) => after <= layers);
  let items = told.map(([, text]) => {
    let item = document.createElement("li");
    item.textContent = text;
    return item;
  });
  if (told.length < KNOW.length) {
    let waiting = document.createElement("li");
    waiting.className = "waiting";
    waiting.textContent = "They'll tell you more when they're ready.";
    items.push(waiting);
  }
  el("know").replaceChildren(...items);
}

let diaryOpen = -1; // how many pages are open, after the first
let diaryPage = 0; // the page being read
let diaryHeard = []; // what each butterfly that reached this person said, oldest first

// mine: the butterflies that have reached the person on the bench now, oldest first
function updateDiary(mine) {
  let open = sitter.doing === "gone" ? DIARY.length - 1 : min(mine.length, DIARY.length - 1);
  if (open === diaryOpen) return;
  let reading = diaryPage === diaryOpen; // they were on the newest page: take them to the next one
  diaryOpen = open;
  diaryHeard = mine.map((butterfly) => butterfly.entry);
  if (reading || diaryPage > open) diaryPage = open;
  updateKnow(open);
  el("diary-count").textContent = open === 0 ? "1 page" : open + 1 + " pages";
  showDiaryPage(diaryPage);
}

function showDiaryPage(page) {
  diaryPage = constrain(page, 0, diaryOpen);
  let [day, text] = DIARY[diaryPage];
  el("diary-day").textContent = day;
  el("diary-text").textContent = text;
  // the words that opened this page, unless they sound like someone is struggling
  let entry = diaryHeard[diaryPage - 1];
  el("diary-heard").textContent = entry && canQuote(entry) ? "Someone told me today: " + quote(parts(entry)[0]) + "." : "";
  el("diary-where").textContent = "Page " + (diaryPage + 1) + " of " + (diaryOpen + 1);
  el("diary-back").disabled = diaryPage === 0;
  el("diary-next").disabled = diaryPage === diaryOpen;
  el("diary-blank").hidden = diaryOpen === DIARY.length - 1;
}

function setUpDiary() {
  el("diary-back").addEventListener("click", () => showDiaryPage(diaryPage - 1));
  el("diary-next").addEventListener("click", () => showDiaryPage(diaryPage + 1));
  // the button by the question opens "Get to know them"
  el("know-them").addEventListener("click", () => {
    let box = el("know-box");
    box.open = true;
    box.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
    box.querySelector("summary").focus();
  });
}
